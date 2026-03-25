function buildStageCard(stage) {
  const studentsMarkup = stage.students.length
    ? stage.students.map((student) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(student.full_name)}</strong>
            <div class="caption">${escapeHtml(student.phone)} • المجموعة ${escapeHtml(student.group_name || "-")}</div>
          </div>
          <span class="pill ${isSubscriptionActive(student) ? "success" : "danger"}">
            ${isSubscriptionActive(student) ? "اشتراك نشط" : "اشتراك غير نشط"}
          </span>
        </div>
      `).join("")
    : createEmptyState("لا يوجد طلاب في هذه المرحلة حتى الآن.");

  return `
    <div class="card">
      <div class="section-head">
        <h3>${stage.label}</h3>
        <span class="pill info">${stage.students.length} طالب</span>
      </div>
      <div class="stack-list">${studentsMarkup}</div>
    </div>
  `;
}

async function initAdminStages() {
  try {
    const { user, approvedStudents } = await loadAdminContext();
    const breakdown = buildStageBreakdown(approvedStudents);

    applySidebarUser(user);

    const stagesGrid = document.getElementById("stagesGrid");
    if (stagesGrid) {
      stagesGrid.innerHTML = Object.values(breakdown).map((stage) => buildStageCard(stage)).join("");
    }
  } catch (error) {
    console.error(error);
  }
}

initAdminStages();
