async function initAttendance() {
  try {
    const { user, student, attendanceRecords } = await loadStudentContext();
    const attendanceStats = buildAttendanceStats(attendanceRecords);

    applySidebarUser(user);

    setText("attendanceName", user.full_name || "-");
    setText("attendanceStage", student ? getStudentStage(student) : "غير متاح");
    setText("attendanceYear", student ? getStudentYear(student) : "غير متاح");
    setText("attendanceBadge", student?.badge || "Starter");

    if (!student || !isProfileComplete(student)) {
      setText("totalLectures", 0);
      setText("attendedLectures", 0);
      setText("absentLectures", 0);
      setText("attendanceRate", "0%");
      const progress = document.getElementById("attendanceProgress");
      if (progress) {
        progress.style.width = "0%";
      }
      return;
    }

    setText("totalLectures", attendanceStats.total);
    setText("attendedLectures", attendanceStats.attended);
    setText("absentLectures", attendanceStats.absent);
    setText("attendanceRate", `${attendanceStats.rate}%`);

    const progress = document.getElementById("attendanceProgress");
    if (progress) {
      progress.style.width = `${attendanceStats.rate}%`;
    }
  } catch (error) {
    console.error(error);
  }
}

initAttendance();
