/* ===== ClinicCare - datlich.js: Giao diện 1 - Đặt lịch khám ===== */

renderLayout("index");

const form = document.getElementById("booking-form");
const fields = {
    fullname: document.getElementById("fullname"),
    phone: document.getElementById("phone"),
    email: document.getElementById("email"),
    department: document.getElementById("department"),
    date: document.getElementById("date"),
    time: document.getElementById("time"),
    symptoms: document.getElementById("symptoms")
};

// Regex số điện thoại Việt Nam: 10 chữ số, bắt đầu bằng 0, đầu số di động 03, 05, 07, 08, 09
const PHONE_REGEX = /^0(3|5|7|8|9)[0-9]{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- Tạo danh sách khung giờ ---------- */
// Tạo các mốc giờ cách nhau 30 phút trong khoảng [from, to]
function createTimeSlots(from, to) {
    const slots = [];
    let [h, m] = from.split(":").map(Number);
    const [endH, endM] = to.split(":").map(Number);
    while (h < endH || (h === endH && m <= endM)) {
        slots.push(String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"));
        m += 30;
        if (m === 60) { h++; m = 0; }
    }
    return slots;
}

function renderTimeOptions() {
    const groups = [
        { label: "Buổi sáng (08:00 - 11:30)", slots: createTimeSlots("08:00", "11:30") },
        { label: "Buổi chiều (13:30 - 17:00)", slots: createTimeSlots("13:30", "17:00") }
    ];
    groups.forEach(function (g) {
        const optgroup = document.createElement("optgroup");
        optgroup.label = g.label;
        g.slots.forEach(function (t) {
            const opt = document.createElement("option");
            opt.value = t;
            opt.textContent = t;
            optgroup.appendChild(opt);
        });
        fields.time.appendChild(optgroup);
    });
}

// Nếu chọn ngày hôm nay thì khóa các giờ đã qua
function updateTimeAvailability() {
    const isToday = fields.date.value === todayISO();
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    fields.time.querySelectorAll("option[value]").forEach(function (opt) {
        if (!opt.value) return;
        const [h, m] = opt.value.split(":").map(Number);
        opt.disabled = isToday && h * 60 + m <= currentMinutes;
    });
    if (fields.time.selectedOptions[0] && fields.time.selectedOptions[0].disabled) {
        fields.time.value = "";
    }
}

/* ---------- Hiển thị lỗi ---------- */
function setError(input, message) {
    const group = input.closest(".form-group");
    group.classList.toggle("invalid", message !== "");
    group.querySelector(".error-msg").textContent = message;
}

/* ---------- Kiểm tra từng trường ---------- */
function validateField(name) {
    const input = fields[name];
    const value = input.value.trim();
    let message = "";

    switch (name) {
        case "fullname":
            if (value === "") message = "Vui lòng nhập họ tên bệnh nhân.";
            else if (value.length < 2) message = "Họ tên quá ngắn.";
            else if (/[0-9]/.test(value)) message = "Họ tên không được chứa chữ số.";
            break;
        case "phone":
            if (value === "") message = "Vui lòng nhập số điện thoại.";
            else if (!PHONE_REGEX.test(value)) message = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0 (VD: 0901234567).";
            break;
        case "email":
            if (value === "") message = "Vui lòng nhập email.";
            else if (!EMAIL_REGEX.test(value)) message = "Email không đúng định dạng.";
            break;
        case "department":
            if (value === "") message = "Vui lòng chọn khoa khám.";
            break;
        case "date":
            if (value === "") message = "Vui lòng chọn ngày khám.";
            else if (value < todayISO()) message = "Không được chọn ngày trong quá khứ.";
            break;
        case "time":
            if (value === "") message = "Vui lòng chọn khung giờ khám.";
            break;
        case "symptoms":
            if (value === "") message = "Vui lòng mô tả triệu chứng bệnh.";
            else if (value.length < 5) message = "Mô tả triệu chứng quá ngắn.";
            break;
    }
    setError(input, message);
    return message === "";
}

function validateForm() {
    let isValid = true;
    Object.keys(fields).forEach(function (name) {
        if (!validateField(name)) isValid = false;
    });
    return isValid;
}

/* ---------- Tạo mã lịch hẹn: CC-[4 số ngẫu nhiên]-[NgàyThángNăm] ---------- */
function generateAppointmentCode(dateISO) {
    const [y, m, d] = dateISO.split("-");
    const list = getAppointments();
    let code;
    do {
        const random = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
        code = `CC-${random}-${d}${m}${y}`;
    } while (list.some(a => a.code === code)); // tránh trùng mã
    return code;
}

/* ---------- Gửi form ---------- */
form.addEventListener("submit", function (e) {
    e.preventDefault();

    if (!validateForm()) {
        const firstError = form.querySelector(".form-group.invalid input, .form-group.invalid select, .form-group.invalid textarea");
        if (firstError) firstError.focus();
        return;
    }

    const list = getAppointments();
    const phone = fields.phone.value.trim();

    // Một số điện thoại không đặt 2 lịch trùng ngày giờ
    const duplicate = list.find(a =>
        a.phone === phone && a.date === fields.date.value && a.time === fields.time.value && a.status !== STATUS.CANCELLED);
    if (duplicate) {
        showModal({
            type: "warning",
            title: "Lịch hẹn bị trùng",
            html: `Số điện thoại này đã có lịch hẹn <b>${duplicate.code}</b> vào ${duplicate.time} ngày ${formatDate(duplicate.date)}.<br>Vui lòng chọn khung giờ khác.`
        });
        return;
    }

    const appointment = {
        code: generateAppointmentCode(fields.date.value),
        name: fields.fullname.value.trim(),
        phone: phone,
        email: fields.email.value.trim(),
        department: fields.department.value,
        date: fields.date.value,
        time: fields.time.value,
        symptoms: fields.symptoms.value.trim(),
        status: STATUS.PENDING,
        createdAt: new Date().toISOString()
    };

    list.push(appointment);
    saveAppointments(list);

    showModal({
        type: "success",
        title: "Đặt lịch thành công!",
        html: `
            Mã lịch hẹn của bạn là:<br>
            <span class="modal-code">${appointment.code}</span>
            <div class="modal-detail">
                <p><b>Bệnh nhân:</b> ${escapeHTML(appointment.name)}</p>
                <p><b>Khoa:</b> ${appointment.department}</p>
                <p><b>Thời gian:</b> ${appointment.time} - ${formatDate(appointment.date)}</p>
                <p><b>Trạng thái:</b> ${appointment.status}</p>
            </div>
            <p class="hint" style="margin-top:10px">Vui lòng lưu lại mã để tra cứu lịch hẹn.</p>`,
        buttons: [
            { text: "Sao chép mã", className: "btn-outline", value: "copy" },
            { text: "Đóng", className: "btn-primary", value: "close" }
        ]
    }).then(function (value) {
        if (value === "copy" && navigator.clipboard) {
            navigator.clipboard.writeText(appointment.code);
        }
    });

    form.reset();
    Object.values(fields).forEach(input => setError(input, ""));
});

form.addEventListener("reset", function () {
    Object.values(fields).forEach(input => setError(input, ""));
});

/* ---------- Kiểm tra ngay khi người dùng nhập ---------- */
Object.keys(fields).forEach(function (name) {
    fields[name].addEventListener("blur", () => validateField(name));
    fields[name].addEventListener("input", function () {
        if (fields[name].closest(".form-group").classList.contains("invalid")) validateField(name);
    });
});

// Chỉ cho nhập số ở ô điện thoại
fields.phone.addEventListener("input", function () {
    this.value = this.value.replace(/[^0-9]/g, "");
});

fields.date.addEventListener("change", updateTimeAvailability);

/* ---------- Khởi tạo ---------- */
fields.date.min = todayISO(); // không cho chọn ngày quá khứ trên lịch
renderTimeOptions();
