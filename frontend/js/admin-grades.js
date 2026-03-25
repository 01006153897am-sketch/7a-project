function buildGradeCard(student) {
  return `
    <form class="student-card grade-form" data-student-id="${student.id}">
      <div class="student-card-head">
        <div>
          <strong>${escapeHtml(student.full_name)}</strong>
          <div class="caption">${escapeHtml(student.stage_label || getStageLabelFromStudent(student))} • ${escapeHtml(student.phone)}</div>
        </div>
        <span class="pill ${isSubscriptionActive(student) ? "success" : "danger"}">
          ${isSubscriptionActive(student) ? "اشتراك نشط" : "اشتراك غير نشط"}
        </span>
      </div>

      <div class="form-grid form-grid-3">
        <input class="input" type="number" name="monthly_grade" min="0" max="100" value="${student.monthly_grade || 0}" placeholder="درجة الشهر" />
        <input class="input" type="number" name="exam_grade" min="0" max="100" value="${student.exam_grade || 0}" placeholder="درجة الاختبارات" />
        <input class="input" type="text" value="${student.final_grade || 0}%" disabled />
      </div>

      <div class="action-row">
        <button class="btn btn-primary" type="submit">حفظ الدرجات</button>
      </div>
    </form>
  `;
}

function renderGradesStudents(students) {
  const container = document.getElementById("gradesStudentsList");
  if (!container) return;

  setText("gradesCountLabel", `${students.length} طالب`);

  if (!students.length) {
    container.innerHTML = createEmptyState("لا يوجد طلاب معتمدون حتى الآن.");
    return;
  }

  container.innerHTML = students.map((student) => buildGradeCard(student)).join("");
}

async function refreshGradesPage() {
  const { user, approvedStudents } = await loadAdminContext();
  applySidebarUser(user);
  renderGradesStudents(approvedStudents);
}

async function handleGradeSubmit(event) {
  const form = event.target.closest(".grade-form");
  if (!form) return;

  event.preventDefault();
  const message = document.getElementById("gradesMessage");
  const formData = new FormData(form);
  const studentId = form.getAttribute("data-student-id");

  message.innerText = "جارٍ تحديث الدرجات...";

  try {
    await updateStudentGrades(studentId, {
      monthly_grade: Number(formData.get("monthly_grade") || 0),
      exam_grade: Number(formData.get("exam_grade") || 0)
    });

    message.innerText = "تم حفظ الدرجات بنجاح.";
    await refreshGradesPage();
  } catch (error) {
    console.error(error);
    message.innerText = error.message;
  }
}

async function initAdminGrades() {
  try {
    document.getElementById("gradesStudentsList")?.addEventListener("submit", handleGradeSubmit);
    await refreshGradesPage();
  } catch (error) {
    console.error(error);
  }
}

initAdminGrades();
