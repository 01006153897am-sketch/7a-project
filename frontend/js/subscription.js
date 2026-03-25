async function initSubscription() {
  try {
    const { user, student } = await loadStudentContext();
    const subscriptionSummary = buildSubscriptionSummary(student);

    applySidebarUser(user);

    setText("subscriptionStatus", subscriptionSummary.status);
    setText("subscriptionStart", subscriptionSummary.start);
    setText("subscriptionEnd", subscriptionSummary.end);
    setText("subscriptionDaysLeft", subscriptionSummary.daysLeft);

    const statusElement = document.getElementById("subscriptionStatus");
    if (statusElement) {
      statusElement.classList.toggle("active", subscriptionSummary.status === "نشط");
      statusElement.classList.toggle("inactive", subscriptionSummary.status !== "نشط");
    }

    const qrImage = document.getElementById("studentQrImage");
    if (qrImage) {
      if (student?.qr_image_path && isProfileComplete(student)) {
        qrImage.src = `${API}${student.qr_image_path}`;
        qrImage.style.display = "block";
      } else {
        qrImage.style.display = "none";
      }
    }

    const qrValue = student && isProfileComplete(student)
      ? (student.qr_code || "لا يوجد QR بعد")
      : "سيظهر الـ QR بعد اعتماد المشرف";
    setHtmlDirectionValue("studentQrCode", qrValue);
  } catch (error) {
    console.error(error);
  }
}

initSubscription();
