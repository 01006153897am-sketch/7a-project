const API = (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) || window.location.origin;
const storedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch (error) {
    return {};
  }
})();

if (localStorage.getItem("token")) {
  window.location.href = storedUser && (storedUser.role === "admin" || storedUser.role === "teacher")
    ? "/admin-dashboard.html"
    : "/dashboard.html";
}

async function sendOTP() {
  const phone = document.getElementById("phone").value.trim();
  const msg = document.getElementById("msg");

  msg.innerText = "جارٍ إرسال الكود...";

  try {
    const res = await fetch(`${API}/auth/send-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ phone })
    });

    const data = await res.json();

    if (!res.ok) {
      msg.innerText = data.detail || "فشل إرسال الكود";
      return;
    }

    localStorage.setItem("phone", phone);
    msg.innerText = data.is_new_user
      ? "تم إنشاء حساب طالب مبدئي وإرسال الكود. بعد تسجيل الدخول سيظهر حسابك للمشرف لاعتماد البيانات."
      : "تم إرسال الكود. راجع التيرمنال مؤقتًا للحصول على OTP.";

    document.getElementById("step1").style.display = "none";
    document.getElementById("step2").style.display = "grid";
  } catch (err) {
    console.error(err);
    msg.innerText = "خطأ في الاتصال بالسيرفر";
  }
}

async function verifyOTP() {
  const phone = localStorage.getItem("phone") || document.getElementById("phone").value.trim();
  const code = document.getElementById("otp").value.trim();
  const msg = document.getElementById("msg");

  msg.innerText = "جارٍ التحقق...";

  try {
    const res = await fetch(`${API}/auth/verify-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ phone, code })
    });

    const data = await res.json();

    if (!res.ok) {
      msg.innerText = data.detail || "كود غير صحيح";
      return;
    }

    localStorage.setItem("token", data.access_token);
    localStorage.setItem("user", JSON.stringify(data.user || {}));

    msg.innerText = "تم تسجيل الدخول بنجاح";

    setTimeout(() => {
      const homeRoute = data.user && (data.user.role === "admin" || data.user.role === "teacher")
        ? "/admin-dashboard.html"
        : "/dashboard.html";
      window.location.href = homeRoute;
    }, 600);
  } catch (err) {
    console.error(err);
    msg.innerText = "خطأ في الاتصال بالسيرفر";
  }
}
