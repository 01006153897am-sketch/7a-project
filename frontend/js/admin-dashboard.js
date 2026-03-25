function renderPendingPreview(pendingStudents) {
  const container = document.getElementById("pendingPreview");
  if (!container) return;

  if (!pendingStudents.length) {
    container.innerHTML = createEmptyState("لا توجد طلبات جديدة حاليًا.");
    return;
  }

  container.innerHTML = pendingStudents.slice(0, 5).map((student) => `
    <div class="list-item">
      <div>
        <strong>${escapeHtml(student.full_name || "طالب جديد")}</strong>
        <div class="caption">${escapeHtml(student.phone || "-")}</div>
      </div>
      <span class="pill warning">بانتظار الاعتماد</span>
    </div>
  `).join("");
}

function renderStageSummary(approvedStudents) {
  const container = document.getElementById("stageSummary");
  if (!container) return;

  const breakdown = buildStageBreakdown(approvedStudents);
  container.innerHTML = Object.values(breakdown).map((stage) => `
    <div class="stage-mini-card">
      <div class="stage-mini-title">${stage.label}</div>
      <div class="stage-mini-count">${stage.students.length}</div>
    </div>
  `).join("");
}

async function initAdminDashboard() {
  try {
    const { user, students, approvedStudents, pendingStudents, attendanceRecords } = await loadAdminContext();
    const todayAttendance = attendanceRecords.filter((record) => isTodayRecord(record));

    applySidebarUser(user);
    setText("totalStudents", students.length);
    setText("pendingStudents", pendingStudents.length);
    setText("activeSubscriptions", approvedStudents.filter((student) => isSubscriptionActive(student)).length);
    setText("todayAttendance", todayAttendance.length);

    renderPendingPreview(pendingStudents);
    renderStageSummary(approvedStudents);
  } catch (error) {
    console.error(error);
  }
}

initAdminDashboard();
