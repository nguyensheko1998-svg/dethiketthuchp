/* ===== ClinicCare - tracuu.js: Giao diện 3 - Lịch hẹn của tôi (dành cho bệnh nhân) ===== */

renderLayout("g3");

const lookupForm = document.getElementById("lookup-form");
const phoneInput = document.getElementById("lookup-phone");
const codeInput = document.getElementById("lookup-code");
const resultBox = document.getElementById("lookup-result");
const PHONE_REGEX = /^0(3|5|7|8|9)[0-9]{8}$/;

let currentPhone = "";

function setError(input, message) {
    const group = input.closest(".form-group");
    group.classList.toggle("invalid", message !== "");
    group.querySelector(".error-msg").textContent = message;
}

/* ---------- Tra cứu ---------- */
lookupForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const phone = phoneInput.value.trim();
    setError(codeInput, "");

    if (phone === "") return setError(phoneInput, "Vui lòng nhập số điện thoại.");
    if (!PHONE_REGEX.test(phone)) return setError(phoneInput, "Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0).");
    setError(phoneInput, "");

    currentPhone = phone;
    renderResult();
});

phoneInput.addEventListener("input", function () {
    this.value = this.value.replace(/[^0-9]/g, "");
});

function renderResult() {
    const code = codeInput.value.trim().toUpperCase();
    let list = getAppointments().filter(a => a.phone === currentPhone);
    if (code !== "") list = list.filter(a => a.code.includes(code));
    list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)); // lịch mới nhất lên đầu

    if (list.length === 0) {
        resultBox.innerHTML = `
            <h2>Không tìm thấy lịch hẹn</h2>
            <p class="hint">Không có lịch hẹn nào khớp với số điện thoại <b>${currentPhone}</b>${code ? " và mã <b>" + escapeHTML(code) + "</b>" : ""}.</p>
            <a href="index.html" class="btn btn-primary" style="margin-top:14px">Đặt lịch khám mới</a>`;
        return;
    }

    resultBox.innerHTML = `
        <h2>Tìm thấy ${list.length} lịch hẹn</h2>
        <p class="hint" style="margin-bottom:14px">Bệnh nhân: <b>${escapeHTML(list[0].name)}</b> - SĐT: ${currentPhone}</p>
        ${list.map(ticketHTML).join("")}`;
}

/* ---------- Phiếu hẹn ---------- */
function ticketHTML(a) {
    const isPending = a.status === STATUS.PENDING;
    const isPast = a.date < todayISO();
    return `
        <div class="ticket ${statusClass(a.status)}">
            <div class="ticket-head">
                <span class="ticket-code">${a.code}</span>
                <span class="badge ${statusClass(a.status)}">${a.status}</span>
            </div>
            <div class="ticket-body">
                <p><span>Khoa khám</span><b>${a.department}</b></p>
                <p><span>Thời gian</span><b>${a.time} - ${formatDate(a.date)}</b></p>
                <p class="full"><span>Triệu chứng</span>${escapeHTML(a.symptoms)}</p>
            </div>
            <div class="ticket-actions">
                ${isPending && !isPast ? `
                    <button class="btn btn-sm btn-outline" onclick="openReschedule('${a.code}')">Đổi giờ khám</button>
                    <button class="btn btn-sm btn-danger" onclick="cancelAppointment('${a.code}')">Hủy lịch</button>` : ""}
                ${a.status !== STATUS.CANCELLED ? `
                    <button class="btn btn-sm btn-primary" onclick="printTicket('${a.code}')">In phiếu hẹn</button>` : ""}
            </div>
        </div>`;
}

/* ---------- Bệnh nhân tự hủy lịch ---------- */
function cancelAppointment(code) {
    showModal({
        type: "warning",
        title: "Hủy lịch hẹn?",
        html: `Bạn có chắc muốn hủy lịch hẹn <b>${code}</b>?<br>Thao tác này không thể hoàn tác.`,
        buttons: [
            { text: "Không", className: "btn-outline", value: false },
            { text: "Hủy lịch", className: "btn-danger", value: true }
        ]
    }).then(function (ok) {
        if (!ok) return;
        const list = getAppointments();
        const item = list.find(a => a.code === code);
        item.status = STATUS.CANCELLED;
        saveAppointments(list);
        renderResult();
        showModal({ type: "success", title: "Đã hủy lịch hẹn", html: `Lịch hẹn <b>${code}</b> đã được hủy.` });
    });
}

/* ---------- Đổi ngày / giờ khám (chỉ khi lịch còn "Chờ xác nhận") ---------- */
function timeOptions(selected) {
    const slots = [];
    ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
     "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00"].forEach(t =>
        slots.push(`<option value="${t}" ${t === selected ? "selected" : ""}>${t}</option>`));
    return slots.join("");
}

function openReschedule(code) {
    const item = getAppointments().find(a => a.code === code);
    showModal({
        type: "warning",
        title: "Đổi giờ khám",
        html: `
            <p>Lịch hẹn <b>${code}</b></p>
            <div class="reschedule">
                <div class="form-group"><label for="new-date">Ngày khám mới</label>
                    <input type="date" id="new-date" min="${todayISO()}" value="${item.date}"></div>
                <div class="form-group"><label for="new-time">Giờ khám mới</label>
                    <select id="new-time">${timeOptions(item.time)}</select></div>
            </div>
            <p class="error-msg" id="reschedule-error"></p>`,
        buttons: [
            { text: "Đóng", className: "btn-outline", value: false },
            { text: "Lưu thay đổi", className: "btn-primary", value: true }
        ]
    }).then(function (ok) {
        if (!ok) return;
        // Modal vẫn còn trong trang thêm 0.2 giây nên đọc được giá trị vừa chọn
        const newDate = document.getElementById("new-date").value;
        const newTime = document.getElementById("new-time").value;
        saveReschedule(code, newDate, newTime);
    });
}

function saveReschedule(code, date, time) {
    if (!date || date < todayISO()) {
        showModal({ type: "error", title: "Ngày không hợp lệ", html: "Không được chọn ngày trong quá khứ." });
        return;
    }
    const list = getAppointments();
    const item = list.find(a => a.code === code);
    const conflict = list.find(a => a.code !== code && a.phone === item.phone &&
        a.date === date && a.time === time && a.status !== STATUS.CANCELLED);
    if (conflict) {
        showModal({ type: "error", title: "Trùng lịch", html: `Bạn đã có lịch hẹn <b>${conflict.code}</b> vào giờ này.` });
        return;
    }
    item.date = date;
    item.time = time;
    saveAppointments(list);
    renderResult();
    showModal({ type: "success", title: "Đã đổi giờ khám", html: `Lịch hẹn <b>${code}</b> được dời sang <b>${time} - ${formatDate(date)}</b>.` });
}

/* ---------- In phiếu hẹn ---------- */
function printTicket(code) {
    const a = getAppointments().find(x => x.code === code);
    document.getElementById("print-area").innerHTML = `
        <div class="print-ticket">
            <h2>PHIẾU HẸN KHÁM BỆNH - CLINICCARE</h2>
            <p class="print-code">${a.code}</p>
            <table>
                <tr><td>Bệnh nhân</td><td>${escapeHTML(a.name)}</td></tr>
                <tr><td>Số điện thoại</td><td>${a.phone}</td></tr>
                <tr><td>Email</td><td>${escapeHTML(a.email)}</td></tr>
                <tr><td>Khoa khám</td><td>${a.department}</td></tr>
                <tr><td>Thời gian</td><td>${a.time} - ${formatDate(a.date)}</td></tr>
                <tr><td>Trạng thái</td><td>${a.status}</td></tr>
            </table>
            <p>Vui lòng đến trước giờ hẹn 15 phút và xuất trình mã lịch hẹn tại quầy tiếp đón.</p>
        </div>`;
    window.print();
}
