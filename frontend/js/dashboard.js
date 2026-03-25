async function initDashboard() {
  try {
    const { user, student, attendanceRecords } = await loadStudentContext();
    const attendanceStats = buildAttendanceStats(attendanceRecords);
    const gradeSummary = buildGradeSummary(student, attendanceStats);
    const subscriptionSummary = buildSubscriptionSummary(student);

    applySidebarUser(user);

    if (!student) {
      setText("welcomeText", "تم تسجيل الدخول بنجاح، لكن لا يوجد ملف طالب مربوط بهذا الحساب حتى الآن.");
      setText("studentName", user.full_name);
      setText("studentGrade", "غير متاح");
      setText("studentYear", "غير متاح");
      setText("studentGroup", "غير متاح");
      setText("quickSubscription", "غير متاح");
      setText("quickLectures", 0);
      setText("quickGrade", "غير متاح");
      setText("quickBadge", "Starter");
      return;
    }

    if (!isProfileComplete(student)) {
      setText("welcomeText", "تم استلام طلبك بنجاح. انتظر اعتماد المشرف لاسمك ومرحلتك والاشتراك.");
      setText("studentName", user.full_name);
      setText("studentGrade", "قيد المراجعة");
      setText("studentYear", "قيد المراجعة");
      setText("studentGroup", "قيد المراجعة");
      setText("quickSubscription", "قيد المراجعة");
      setText("quickLectures", attendanceStats.total);
      setText("quickGrade", "قيد المراجعة");
      setText("quickBadge", student.badge || "Starter");
      return;
    }

    setText("welcomeText", `مرحبًا ${user.full_name}`);
    setText("studentName", user.full_name);
    setText("studentGrade", getStudentStage(student));
    setText("studentYear", getStudentYear(student));
    setText("studentGroup", getStudentGroup(student));
    setText("quickSubscription", subscriptionSummary.status);
    setText("quickLectures", attendanceStats.total);
    setText("quickGrade", `${gradeSummary.finalGrade}%`);
    setText("quickBadge", student.badge || "Starter");
  } catch (error) {
    console.error(error);
    setText("welcomeText", "تعذر تحميل البيانات");
  }
}

initDashboard();
