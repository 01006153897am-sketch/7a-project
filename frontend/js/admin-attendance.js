let scannerStream = null;
let barcodeDetector = null;
let scannerTimer = null;
let lastDetectedCode = "";
let isSubmittingScan = false;
let latestStudents = [];
let latestAttendance = [];

function stopScanner() {
  if (scannerTimer) {
    clearTimeout(scannerTimer);
    scannerTimer = null;
  }

  if (scannerStream) {
    for (const track of scannerStream.getTracks()) {
      track.stop();
    }
    scannerStream = null;
  }

  const video = document.getElementById("scannerVideo");
  if (video) {
    video.srcObject = null;
  }
}

async function processQrCode(qrCode, status) {
  if (!qrCode || isSubmittingScan) return;
  if (qrCode === lastDetectedCode) return;

  const scanMessage = document.getElementById("scanMessage");
  const lastScanResult = document.getElementById("lastScanResult");

  lastDetectedCode = qrCode;
  isSubmittingScan = true;
  scanMessage.innerText = "جارٍ تسجيل الحضور...";

  try {
    const result = await scanAttendance({
      qr_code: qrCode,
      status
    });

    scanMessage.innerText = result.message || "تم تسجيل الحضور بنجاح.";
    lastScanResult.innerHTML = `
      <strong>${escapeHtml(result.student.full_name || "طالب")}</strong>
      <div class="caption">${escapeHtml(result.student.grade || "-")} • ${escapeHtml(result.student.academic_year || "-")}</div>
      <div class="caption">النقاط الحالية: ${result.student.points} • الشارة: ${escapeHtml(result.student.badge || "-")}</div>
    `;

    await refreshAttendancePage();
  } catch (error) {
    console.error(error);
    scanMessage.innerText = error.message;
  } finally {
    isSubmittingScan = false;
    setTimeout(() => {
      lastDetectedCode = "";
    }, 2000);
  }
}

async function scanLoop() {
  if (!barcodeDetector || !scannerStream) return;

  const video = document.getElementById("scannerVideo");
  const statusSelect = document.querySelector('#scanForm select[name="status"]');

  try {
    if (video && video.readyState >= 2) {
      const results = await barcodeDetector.detect(video);
      if (results.length && results[0].rawValue) {
        await processQrCode(results[0].rawValue, statusSelect?.value || "present");
      }
    }
  } catch (error) {
    console.error(error);
  } finally {
    scannerTimer = setTimeout(scanLoop, 900);
  }
}

async function startScanner() {
  const supportText = document.getElementById("cameraSupportText");

  if (!("BarcodeDetector" in window)) {
    supportText.innerText = "المتصفح الحالي لا يدعم قراءة QR بالكاميرا. استخدم الإدخال اليدوي.";
    return;
  }

  if (!barcodeDetector) {
    barcodeDetector = new BarcodeDetector({ formats: ["qr_code"] });
  }

  try {
    scannerStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });

    const video = document.getElementById("scannerVideo");
    if (video) {
      video.srcObject = scannerStream;
      await video.play();
    }

    supportText.innerText = "الكاميرا تعمل الآن. وجه الـ QR أمام العدسة لتسجيل الحضور.";
    scanLoop();
  } catch (error) {
    console.error(error);
    supportText.innerText = "تعذر تشغيل الكاميرا. استخدم الإدخال اليدوي.";
  }
}

function renderTodayAttendance(records, students) {
  const container = document.getElementById("todayAttendanceList");
  const todayRecords = records.filter((record) => isTodayRecord(record)).slice().reverse();
  const studentMap = new Map(students.map((student) => [student.id, student]));

  setText("todayAttendanceLabel", `${todayRecords.length} عملية`);

  if (!container) return;
  if (!todayRecords.length) {
    container.innerHTML = createEmptyState("لا توجد عمليات حضور اليوم حتى الآن.");
    return;
  }

  container.innerHTML = todayRecords.map((record) => {
    const student = studentMap.get(record.student_id);
    const statusLabel = record.status === "late" ? "متأخر" : record.status === "absent" ? "غائب" : "حاضر";
    const statusClass = record.status === "late" ? "warning" : record.status === "absent" ? "danger" : "success";

    return `
      <div class="list-item">
        <div>
          <strong>${escapeHtml(student?.full_name || "طالب غير معروف")}</strong>
          <div class="caption">${escapeHtml(student?.stage_label || getStageLabelFromStudent(student))} • ${formatDateTime(record.created_at)}</div>
        </div>
        <span class="pill ${statusClass}">${statusLabel}</span>
      </div>
    `;
  }).join("");
}

async function refreshAttendancePage() {
  const { user, students, attendanceRecords } = await loadAdminContext();
  latestStudents = students;
  latestAttendance = attendanceRecords;
  applySidebarUser(user);
  renderTodayAttendance(attendanceRecords, students);
}

async function handleManualScan(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);

  await processQrCode(
    String(formData.get("qr_code") || "").trim(),
    String(formData.get("status") || "present")
  );

  form.reset();
}

async function initAdminAttendance() {
  try {
    document.getElementById("startScanBtn")?.addEventListener("click", startScanner);
    document.getElementById("stopScanBtn")?.addEventListener("click", stopScanner);
    document.getElementById("scanForm")?.addEventListener("submit", handleManualScan);
    await refreshAttendancePage();
  } catch (error) {
    console.error(error);
  }
}

window.addEventListener("beforeunload", stopScanner);
initAdminAttendance();
