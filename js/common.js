/* ===== ClinicCare - common.js: dữ liệu dùng chung, menu, modal ===== */

const STUDENT = { name: "Nguyễn Bình Phước", mssv: "231A010795" };

// Link kết quả các bài tập trước
const EXERCISE_LINKS = {
    bt37: "bt37.html",
    bt38: "bt38.html",
    bt39: "bt39.html"
};

const STORAGE_KEY = "clinicCare_appointments";
const DEPARTMENTS = ["Nội", "Ngoại", "Nhi", "Răng Hàm Mặt"];
const STATUS = { PENDING: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", CANCELLED: "Đã hủy" };

/* ---------- localStorage ---------- */
function getAppointments() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
        return [];
    }
}

function saveAppointments(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/* ---------- Hàm tiện ích ---------- */
// "2026-12-15" -> "15/12/2026"
function formatDate(isoDate) {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
}

// Ngày hôm nay dạng yyyy-mm-dd (theo giờ máy)
function todayISO() {
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${m}-${d}`;
}

function statusClass(status) {
    if (status === STATUS.CONFIRMED) return "confirmed";
    if (status === STATUS.CANCELLED) return "cancelled";
    return "pending";
}

// Chống chèn mã HTML khi hiển thị dữ liệu người dùng nhập
function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

/* ---------- Header & Footer ---------- */
function renderLayout(activePage) {
    const menu = [
        { href: "index.html", label: "Đặt lịch khám", key: "index" },
        { href: "quanly.html", label: "Quản lý lịch hẹn", key: "quanly" },
        { href: "tracuu.html", label: "Lịch hẹn của tôi", key: "g3" }
    ];
    const navLinks = menu
        .map(item => `<a href="${item.href}" class="${item.key === activePage ? "active" : ""}">${item.label}</a>`)
        .join("");

    const header = document.createElement("header");
    header.className = "site-header";
    header.innerHTML = `
        <div class="container header-inner">
            <a href="index.html" class="logo"><img src="images/logo.png" alt="Logo ClinicCare">Clinic<span>Care</span></a>
            <button class="menu-toggle" id="menu-toggle" aria-label="Mở menu">☰</button>
            <nav class="nav" id="nav">
                ${navLinks}
                <span class="divider"></span>
                <a href="${EXERCISE_LINKS.bt37}" class="ex ${activePage === "bt37" ? "active" : ""}">BT37</a>
                <a href="${EXERCISE_LINKS.bt38}" class="ex ${activePage === "bt38" ? "active" : ""}">BT38</a>
                <a href="${EXERCISE_LINKS.bt39}" class="ex ${activePage === "bt39" ? "active" : ""}">BT39</a>
            </nav>
        </div>`;
    document.body.prepend(header);

    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `
        <div class="container footer-inner">
            <span>© 2026 ClinicCare - Hệ thống đặt lịch khám bệnh</span>
            <span>${STUDENT.name} - MSSV: ${STUDENT.mssv}</span>
        </div>`;
    document.body.appendChild(footer);

    // Nút menu trên điện thoại
    document.getElementById("menu-toggle").addEventListener("click", function () {
        document.getElementById("nav").classList.toggle("open");
    });
}

/* ---------- Modal tùy chỉnh (thay cho alert / confirm) ---------- */
// options: { type: "success" | "warning" | "error", title, html, buttons: [{ text, className, value }] }
// Trả về Promise với value của nút người dùng bấm
function showModal(options) {
    return new Promise(function (resolve) {
        const icons = { success: "✓", warning: "!", error: "✕" };
        const type = options.type || "success";
        const buttons = options.buttons || [{ text: "Đóng", className: "btn-primary", value: true }];

        const overlay = document.createElement("div");
        overlay.className = "modal-overlay";
        overlay.innerHTML = `
            <div class="modal" role="dialog" aria-modal="true">
                <div class="modal-icon ${type}">${icons[type]}</div>
                <h3>${options.title}</h3>
                <div class="modal-body">${options.html || ""}</div>
                <div class="modal-actions"></div>
            </div>`;

        const actions = overlay.querySelector(".modal-actions");
        buttons.forEach(function (b) {
            const btn = document.createElement("button");
            btn.className = "btn " + b.className;
            btn.textContent = b.text;
            btn.addEventListener("click", () => close(b.value));
            actions.appendChild(btn);
        });

        // Bấm ra ngoài hoặc phím Esc để đóng
        overlay.addEventListener("click", e => { if (e.target === overlay) close(false); });
        function onKey(e) { if (e.key === "Escape") close(false); }
        document.addEventListener("keydown", onKey);

        function close(value) {
            overlay.classList.remove("show");
            document.removeEventListener("keydown", onKey);
            setTimeout(() => overlay.remove(), 200);
            resolve(value);
        }

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add("show"));
    });
}
