/* ===== ClinicCare - quanly.js: Giao diện 2 - Tra cứu & Quản lý lịch hẹn ===== */

renderLayout("quanly");

const searchInput = document.getElementById("search");
const filterStatus = document.getElementById("filter-status");
const sortSelect = document.getElementById("sort-order");
const tableBody = document.getElementById("table-body");
const resultCount = document.getElementById("result-count");
const sortIcon = document.getElementById("sort-icon");

/* ---------- Lọc + sắp xếp + hiển thị bảng ---------- */
function renderTable() {
    const all = getAppointments();
    const keyword = searchInput.value.trim().toLowerCase();
    const status = filterStatus.value;
    const order = sortSelect.value;

    // 1. Tìm kiếm theo số điện thoại hoặc mã lịch hẹn
    let list = all.filter(function (a) {
        const matchKeyword = keyword === "" ||
            a.phone.includes(keyword) ||
            a.code.toLowerCase().includes(keyword);
        const matchStatus = status === "" || a.status === status;
        return matchKeyword && matchStatus;
    });

    // 2. Sắp xếp theo ngày + giờ khám
    list.sort(function (a, b) {
        const ta = a.date + " " + a.time;
        const tb = b.date + " " + b.time;
        if (ta === tb) return 0;
        const result = ta > tb ? 1 : -1;
        return order === "asc" ? result : -result;
    });
    sortIcon.textContent = order === "asc" ? "▲" : "▼";

    resultCount.textContent = `Hiển thị ${list.length} / ${all.length} lịch hẹn`;

    // 3. Vẽ bảng
    if (list.length === 0) {
        tableBody.innerHTML = `<tr class="empty-row"><td colspan="8">${
            all.length === 0
                ? 'Chưa có lịch hẹn nào. <a href="index.html">Đặt lịch khám ngay</a>'
                : "Không tìm thấy lịch hẹn phù hợp."
        }</td></tr>`;
        return;
    }

    tableBody.innerHTML = list.map(function (a, index) {
        let actions = "—";
        if (a.status === STATUS.PENDING) {
            actions = `
                <button class="btn btn-sm btn-success" data-action="confirm" data-code="${a.code}">Xác nhận</button>
                <button class="btn btn-sm btn-danger" data-action="cancel" data-code="${a.code}">Hủy</button>`;
        }
        return `
            <tr>
                <td>${index + 1}</td>
                <td class="code">${a.code}</td>
                <td>${escapeHTML(a.name)}</td>
                <td>${a.phone}</td>
                <td>${a.department}</td>
                <td>${a.time} - ${formatDate(a.date)}</td>
                <td><span class="badge ${statusClass(a.status)}">${a.status}</span></td>
                <td class="actions">${actions}</td>
            </tr>`;
    }).join("");
}

/* ---------- Thay đổi trạng thái ---------- */
function updateStatus(code, newStatus) {
    const list = getAppointments();
    const item = list.find(a => a.code === code);
    if (!item || item.status !== STATUS.PENDING) return;
    item.status = newStatus;
    saveAppointments(list); // cập nhật lại localStorage
    renderTable();
}

// Dùng một sự kiện cho cả bảng (event delegation)
tableBody.addEventListener("click", function (e) {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const code = btn.dataset.code;

    if (btn.dataset.action === "confirm") {
        updateStatus(code, STATUS.CONFIRMED);
    } else {
        showModal({
            type: "warning",
            title: "Hủy lịch hẹn?",
            html: `Bạn có chắc muốn hủy lịch hẹn <b>${code}</b>?`,
            buttons: [
                { text: "Không", className: "btn-outline", value: false },
                { text: "Hủy lịch", className: "btn-danger", value: true }
            ]
        }).then(function (ok) {
            if (ok) updateStatus(code, STATUS.CANCELLED);
        });
    }
});

/* ---------- Sự kiện ---------- */
searchInput.addEventListener("input", renderTable);
filterStatus.addEventListener("change", renderTable);
sortSelect.addEventListener("change", renderTable);

// Bấm tiêu đề cột "Ngày giờ khám" để đảo chiều sắp xếp
document.getElementById("th-date").addEventListener("click", function () {
    sortSelect.value = sortSelect.value === "asc" ? "desc" : "asc";
    renderTable();
});

// Cập nhật khi dữ liệu thay đổi ở tab khác
window.addEventListener("storage", renderTable);

renderTable();
