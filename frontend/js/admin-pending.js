function buildPendingCard(student) {
  return `
    <form class="student-card pending-form" data-student-id="${student.id}">
      <div class="student-card-head">
        <div>
          <strong>${escapeHtml(student.phone || "-")}</strong>
          <div class="caption">تم إنشاء الحساب وينتظر اعتماد البيانات</div>
        </div>
        <span class="pill warning">جديد</span>
      </div>

      <div class="form-grid form-grid-2">
        <input class="input" type="text" name="full_name" placeholder="اسم الطالب" value="" required />
        <input class="input" type="text" value="${escapeHtml(student.phone || "")}" disabled />
        <select class="input select" name="stage_key" required>
          ${getStageOptionsMarkup(student.stage_key || "")}
        </select>
        <input class="input" type="text" name="group_name" value="${escapeHtml(student.group_name || "A")}" placeholder="المجموعة" />
        <input class="input" type="number" name="monthly_grade" min="0" max="100" value="${student.monthly_grade || 0}" placeholder="درجة الشهر" />
        <input class="input" type="number" name="exam_grade" min="0" max="100" value="${student.exam_grade || 0}" placeholder="درجة الاختبارات" />
        <label class="checkbox-card">
          <input type="checkbox" name="subscription_active" ${isSubscriptionActive(student) ? "checked" : ""} />
          <span>تفعيل الاشتراك</span>
        </label>
        <button class="btn btn-primary" type="submit">اعتماد الطالب</button>
      </div>
    </form>
  `;
}

function renderPendingStudents(pendingStudents) {
  const container = document.getElementById("pendingStudentsList");
  if (!container) return;

  setText("pendingCountLabel", `${pendingStudents.length} طلب`);

  if (!pendingStudents.length) {
    container.innerHTML = createEmptyState("لا توجد طلبات انتظار حاليًا.");
    return;
  }

  container.innerHTML = pendingStudents.map((student) => buildPendingCard(student)).join("");
}

async function refreshPendingPage() {
  const { user, pendingStudents } = await loadAdminContext();
  applySidebarUser(user);
  renderPendingStudents(pendingStudents);
}

async function handleCreateStudent(event) {
  event.preventDefault();
  const message = document.getElementById("pendingMessage");
  const form = event.currentTarget;
  const formData = new FormData(form);

  message.innerText = "جارٍ إضافة الطالب...";

  try {
    await createStudent({
      full_name: formData.get("full_name"),
      phone: formData.get("phone"),
      stage_key: formData.get("stage_key"),
      group_name: formData.get("group_name"),
      monthly_grade: Number(formData.get("monthly_grade") || 0),
      exam_grade: Number(formData.get("exam_grade") || 0),
      subscription_active: formData.get("subscription_active") === "on"
    });

    form.reset();
    message.innerText = "تم إضافة الطالب أو استكمال بياناته بنجاح.";
    await refreshPendingPage();
  } catch (error) {
    console.error(error);
    message.innerText = error.message;
  }
}

async function handlePendingApprove(event) {
  const form = event.target.closest(".pending-form");
  if (!form) return;

  event.preventDefault();
  const message = document.getElementById("pendingMessage");
  const formData = new FormData(form);
  const studentId = form.getAttribute("data-student-id");

  message.innerText = "جارٍ اعتماد بيانات الطالب...";

  try {
    await approveStudent(studentId, {
      full_name: formData.get("full_name"),
      stage_key: formData.get("stage_key"),
      group_name: formData.get("group_name"),
      monthly_grade: Number(formData.get("monthly_grade") || 0),
      exam_grade: Number(formData.get("exam_grade") || 0),
      subscription_active: formData.get("subscription_active") === "on"
    });

    message.innerText = "تم اعتماد الطالب بنجاح.";
    await refreshPendingPage();
  } catch (error) {
    console.error(error);
    message.innerText = error.message;
  }
}

async function initAdminPending() {
  try {
    const createStageSelect = document.getElementById("createStageSelect");
    if (createStageSelect) {
      createStageSelect.innerHTML = getStageOptionsMarkup("prep-1");
    }

    document.getElementById("createStudentForm")?.addEventListener("submit", handleCreateStudent);
    document.getElementById("pendingStudentsList")?.addEventListener("submit", handlePendingApprove);

    await refreshPendingPage();
  } catch (error) {
    console.error(error);
  }
}

initAdminPending();
