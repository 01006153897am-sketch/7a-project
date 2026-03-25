const API = (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) || window.location.origin;
const APP_ROUTES = {
  login: "/",
  dashboard: "/dashboard.html",
  grades: "/grades.html",
  attendance: "/attendance.html",
  subscription: "/subscription.html",
  adminDashboard: "/admin-dashboard.html",
  adminPending: "/admin-pending.html",
  adminAttendance: "/admin-attendance.html",
  adminStages: "/admin-stages.html",
  adminGrades: "/admin-grades.html"
};

const STAGE_OPTIONS = [
  { key: "prep-1", label: "أولى إعدادي", grade: "إعدادي", academicYear: "أولى" },
  { key: "prep-2", label: "ثانية إعدادي", grade: "إعدادي", academicYear: "ثانية" },
  { key: "prep-3", label: "ثالثة إعدادي", grade: "إعدادي", academicYear: "ثالثة" },
  { key: "sec-1", label: "أولى ثانوي", grade: "ثانوي", academicYear: "أولى" },
  { key: "sec-2", label: "ثانية ثانوي", grade: "ثانوي", academicYear: "ثانية" },
  { key: "sec-3", label: "ثالثة ثانوي", grade: "ثانوي", academicYear: "ثالثة" }
];

function getToken() {
  return localStorage.getItem("token");
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch (error) {
    return {};
  }
}

function isStaffRole(role) {
  return role === "admin" || role === "teacher";
}

function getHomeRouteForRole(role) {
  return isStaffRole(role) ? APP_ROUTES.adminDashboard : APP_ROUTES.dashboard;
}

function authHeaders() {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json"
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("phone");
  window.location.href = APP_ROUTES.login;
}

function redirectToLogin() {
  if (window.location.pathname !== APP_ROUTES.login) {
    window.location.href = APP_ROUTES.login;
  }
}

function redirectToRoleHome(role) {
  window.location.href = getHomeRouteForRole(role);
}

async function fetchJSON(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      logout();
    }

    throw new Error(data.detail || "حدث خطأ أثناء تحميل البيانات");
  }

  return data;
}

async function getCurrentUser() {
  const token = getToken();
  if (!token) {
    redirectToLogin();
    throw new Error("No token");
  }

  return fetchJSON("/auth/me", {
    headers: authHeaders()
  });
}

async function getStudents() {
  return fetchJSON("/students/", {
    headers: authHeaders()
  });
}

async function getPendingStudents() {
  return fetchJSON("/students/pending", {
    headers: authHeaders()
  });
}

async function getAttendanceRecords() {
  return fetchJSON("/attendance/", {
    headers: authHeaders()
  });
}

async function createStudent(payload) {
  return fetchJSON("/students/", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
}

async function approveStudent(studentId, payload) {
  return fetchJSON(`/students/${studentId}/approve`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
}

async function updateStudentGrades(studentId, payload) {
  return fetchJSON(`/students/${studentId}/grades`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
}

async function scanAttendance(payload) {
  return fetchJSON("/attendance/scan", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
}

async function loadStudentContext() {
  const [user, students, attendanceRecords] = await Promise.all([
    getCurrentUser(),
    getStudents(),
    getAttendanceRecords().catch(() => [])
  ]);

  if (isStaffRole(user.role)) {
    redirectToRoleHome(user.role);
    throw new Error("Staff user redirected to admin panel");
  }

  const normalizedStudents = Array.isArray(students) ? students : [];

  return {
    user,
    students: normalizedStudents,
    student: normalizedStudents[0] || null,
    attendanceRecords: Array.isArray(attendanceRecords) ? attendanceRecords : []
  };
}

async function loadAdminContext() {
  const [user, students, attendanceRecords] = await Promise.all([
    getCurrentUser(),
    getStudents(),
    getAttendanceRecords().catch(() => [])
  ]);

  if (!isStaffRole(user.role)) {
    redirectToRoleHome(user.role);
    throw new Error("Student user redirected to student panel");
  }

  const normalizedStudents = Array.isArray(students) ? students : [];
  const normalizedAttendance = Array.isArray(attendanceRecords) ? attendanceRecords : [];

  return {
    user,
    students: normalizedStudents,
    approvedStudents: normalizedStudents.filter((student) => isProfileComplete(student)),
    pendingStudents: normalizedStudents.filter((student) => !isProfileComplete(student)),
    attendanceRecords: normalizedAttendance
  };
}

function setText(id, value, fallback = "-") {
  const element = document.getElementById(id);
  if (element) {
    element.innerText = value ?? fallback;
  }
}

function setHtmlDirectionValue(id, value, fallback = "-") {
  const element = document.getElementById(id);
  if (element) {
    const finalValue = value ?? fallback;
    element.innerText = finalValue;
    element.dir = finalValue === "لا يوجد QR بعد" ? "rtl" : "ltr";
  }
}

function setChecked(id, checked) {
  const element = document.getElementById(id);
  if (element) {
    element.checked = Boolean(checked);
  }
}

function getRoleLabel(role) {
  if (role === "admin") return "مسؤول";
  if (role === "teacher") return "مشرف";
  if (role === "student") return "طالب";
  return role || "-";
}

function getStageOption(stageKey) {
  return STAGE_OPTIONS.find((option) => option.key === stageKey) || null;
}

function getStageLabelFromStudent(student) {
  if (!student) return "غير محدد";
  if (student.stage_label) return student.stage_label;

  const option = STAGE_OPTIONS.find((item) => (
    item.grade === student.grade && item.academicYear === student.academic_year
  ));

  return option ? option.label : "غير محدد";
}

function getStudentStage(student) {
  return student?.grade || "غير محدد";
}

function getStudentYear(student) {
  return student?.academic_year || "غير محدد";
}

function getStudentGroup(student) {
  return student?.group_name || "غير محدد";
}

function isProfileComplete(student) {
  return Boolean(student?.is_profile_complete);
}

function isSubscriptionActive(student) {
  return Boolean(student?.subscription_active);
}

function buildAttendanceStats(records) {
  const normalized = Array.isArray(records) ? records : [];
  const total = normalized.length;
  const attended = normalized.filter((record) => record.status === "present" || record.status === "late").length;
  const absent = normalized.filter((record) => record.status === "absent").length;
  const rate = total ? Math.round((attended / total) * 100) : 0;

  return { total, attended, absent, rate };
}

function buildGradeSummary(student, attendanceStats) {
  const monthly = Number(student?.monthly_grade ?? 0);
  const exam = Number(student?.exam_grade ?? 0);
  const finalGrade = Number(student?.final_grade ?? Math.round((monthly + exam) / 2));

  return {
    monthly,
    exam,
    finalGrade: Number.isFinite(finalGrade) ? finalGrade : Math.round((attendanceStats.rate || 0) / 2)
  };
}

function buildSubscriptionSummary(student) {
  if (!student) {
    return {
      status: "غير متاح",
      start: "-",
      end: "-",
      daysLeft: "-"
    };
  }

  if (!isSubscriptionActive(student)) {
    return {
      status: "غير نشط",
      start: "-",
      end: "-",
      daysLeft: "-"
    };
  }

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / msPerDay));

  return {
    status: "نشط",
    start: formatDate(start),
    end: formatDate(end),
    daysLeft: `${daysLeft} يوم`
  };
}

function getTodayDateString() {
  return formatDate(new Date());
}

function isTodayRecord(record) {
  return formatDate(new Date(record.created_at)) === getTodayDateString();
}

function formatDate(dateValue) {
  if (!(dateValue instanceof Date) || Number.isNaN(dateValue.getTime())) {
    return "-";
  }

  const year = dateValue.getFullYear();
  const month = String(dateValue.getMonth() + 1).padStart(2, "0");
  const day = String(dateValue.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function buildStageBreakdown(students) {
  const breakdown = {};
  for (const option of STAGE_OPTIONS) {
    breakdown[option.key] = {
      ...option,
      students: []
    };
  }

  for (const student of students) {
    const stageKey = student.stage_key;
    if (stageKey && breakdown[stageKey]) {
      breakdown[stageKey].students.push(student);
    }
  }

  return breakdown;
}

function getStageOptionsMarkup(selectedKey = "") {
  return STAGE_OPTIONS.map((option) => (
    `<option value="${option.key}" ${option.key === selectedKey ? "selected" : ""}>${option.label}</option>`
  )).join("");
}

function createEmptyState(message) {
  return `<div class="empty-note">${message}</div>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function applySidebarUser(user) {
  const sidebarName = document.getElementById("sidebarName");
  const sidebarRole = document.getElementById("sidebarRole");
  const roleChip = document.getElementById("roleChip");

  if (sidebarName) sidebarName.innerText = user.full_name || "-";
  if (sidebarRole) sidebarRole.innerText = `الصلاحية: ${getRoleLabel(user.role)}`;
  if (roleChip) roleChip.innerText = getRoleLabel(user.role);
}
