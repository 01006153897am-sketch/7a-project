async function initGrades() {
  try {
    const { user, student, attendanceRecords } = await loadStudentContext();
    const attendanceStats = buildAttendanceStats(attendanceRecords);
    const gradeSummary = buildGradeSummary(student, attendanceStats);

    applySidebarUser(user);

    setText("gradesName", user.full_name || "-");
    setText("gradesStage", student ? getStudentStage(student) : "غير متاح");
    setText("gradesYear", student ? getStudentYear(student) : "غير متاح");
    setText("gradesGroup", student ? getStudentGroup(student) : "غير متاح");
    setText("gradesBadge", student?.badge || "Starter");

    if (!student || !isProfileComplete(student)) {
      setText("monthlyGrade", "قيد المراجعة");
      setText("examGrade", "قيد المراجعة");
      setText("finalGrade", "قيد المراجعة");
      return;
    }

    setText("monthlyGrade", `${gradeSummary.monthly}%`);
    setText("examGrade", `${gradeSummary.exam}%`);
    setText("finalGrade", `${gradeSummary.finalGrade}%`);
  } catch (error) {
    console.error(error);
  }
}

initGrades();
