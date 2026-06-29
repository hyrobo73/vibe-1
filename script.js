const STORAGE_KEY = "pastel-yellow-calendar-todos-v2";
    const daysEl = document.getElementById("days");
    const tableBody = document.getElementById("tableBody");
    const calendarPanel = document.getElementById("calendarPanel");
    const tablePanel = document.getElementById("tablePanel");
    const periodTitle = document.getElementById("periodTitle");
    const selectedDateTitle = document.getElementById("selectedDateTitle");
    const selectedDateSub = document.getElementById("selectedDateSub");
    const todoForm = document.getElementById("todoForm");
    const todoInput = document.getElementById("todoInput");
    const todoList = document.getElementById("todoList");
    const stats = document.getElementById("stats");
    const statusEl = document.getElementById("status");
    const exportStart = document.getElementById("exportStart");
    const exportEnd = document.getElementById("exportEnd");
    const excelInput = document.getElementById("excelInput");
    const importMode = document.getElementById("importMode");

    let todos = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    let current = new Date();
    let selected = new Date();
    let view = "month";
    let displayMode = "calendar";

    const ymd = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const parseDateInput = (value) => {
      if (!value) return null;
      const [year, month, day] = value.split("-").map(Number);
      return new Date(year, month - 1, day);
    };

    const sameDate = (a, b) => ymd(a) === ymd(b);

    const formatKorean = (date) =>
      date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });

    const weekday = (date) =>
      date.toLocaleDateString("ko-KR", { weekday: "long" });

    const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));

    function setStatus(message, isError = false) {
      statusEl.textContent = message;
      statusEl.classList.toggle("error", isError);
      if (message) window.clearTimeout(setStatus.timer);
      if (message) {
        setStatus.timer = window.setTimeout(() => {
          statusEl.textContent = "";
          statusEl.classList.remove("error");
        }, 4500);
      }
    }

    function startOfWeek(date) {
      const copy = new Date(date);
      copy.setDate(copy.getDate() - copy.getDay());
      copy.setHours(0, 0, 0, 0);
      return copy;
    }

    function getVisibleDates() {
      if (view === "week") {
        const start = startOfWeek(current);
        return Array.from({ length: 7 }, (_, i) => {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          return d;
        });
      }

      const first = new Date(current.getFullYear(), current.getMonth(), 1);
      const start = startOfWeek(first);
      return Array.from({ length: 42 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }

    function updateDefaultExportRange() {
      const dates = getVisibleDates();
      exportStart.value = ymd(dates[0]);
      exportEnd.value = ymd(dates[dates.length - 1]);
    }

    function updateTitle() {
      if (view === "month") {
        periodTitle.textContent = current.toLocaleDateString("ko-KR", { year: "numeric", month: "long" });
      } else {
        const start = startOfWeek(current);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        periodTitle.textContent = `${start.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })} - ${end.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}`;
      }
    }

    function renderCalendar() {
      updateTitle();
      daysEl.innerHTML = "";

      const today = new Date();
      getVisibleDates().forEach((date) => {
        const key = ymd(date);
        const dayTodos = todos[key] || [];

        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "day";
        if (view === "month" && date.getMonth() !== current.getMonth()) cell.classList.add("other");
        if (sameDate(date, today)) cell.classList.add("today");
        if (sameDate(date, selected)) cell.classList.add("selected");

        cell.innerHTML = `
          <span class="date-num">${date.getDate()}</span>
          <ul class="todo-preview">
            ${dayTodos.slice(0, 3).map(todo => `<li class="${todo.done ? "done" : ""}">${escapeHtml(todo.text)}</li>`).join("")}
          </ul>
          ${dayTodos.length > 3 ? `<div class="more">+ ${dayTodos.length - 3}개 더</div>` : ""}
        `;

        cell.addEventListener("click", () => {
          selected = new Date(date);
          render();
          todoInput.focus();
        });

        daysEl.appendChild(cell);
      });
    }

    function renderTable() {
      const dates = getVisibleDates();
      tableBody.innerHTML = dates.map((date) => {
        const key = ymd(date);
        const list = todos[key] || [];
        const doneCount = list.filter(todo => todo.done).length;
        const todoHtml = list.length
          ? list.map((todo, index) => `
            <label class="table-todo-item ${todo.done ? "done" : ""}">
              <input type="checkbox" ${todo.done ? "checked" : ""} data-table-toggle="${key}" data-index="${index}" />
              <span>${escapeHtml(todo.text)}</span>
            </label>
          `).join("")
          : `<span class="hint">등록된 할 일이 없습니다.</span>`;

        return `
          <tr data-select-date="${key}">
            <td class="table-date">${key}</td>
            <td>${weekday(date)}</td>
            <td><div class="table-todos">${todoHtml}</div></td>
            <td class="table-count">${list.length}</td>
            <td class="table-count">${doneCount}</td>
          </tr>
        `;
      }).join("");
    }

    function renderTodoPanel() {
      const key = ymd(selected);
      const list = todos[key] || [];
      const doneCount = list.filter(todo => todo.done).length;

      selectedDateTitle.textContent = formatKorean(selected);
      selectedDateSub.textContent = `${list.length}개의 할 일 · ${doneCount}개 완료`;

      if (!list.length) {
        todoList.innerHTML = `<li class="empty">아직 등록된 할 일이 없습니다.</li>`;
      } else {
        todoList.innerHTML = list.map((todo, index) => `
          <li class="todo-item ${todo.done ? "done" : ""}">
            <input type="checkbox" ${todo.done ? "checked" : ""} data-action="toggle" data-index="${index}" aria-label="완료 체크" />
            <span class="todo-text">${escapeHtml(todo.text)}</span>
            <button class="delete" data-action="delete" data-index="${index}" aria-label="삭제">삭제</button>
          </li>
        `).join("");
      }

      stats.innerHTML = `
        <span>전체 ${list.length}</span>
        <span>완료 ${doneCount}</span>
        <span>남은 일 ${list.length - doneCount}</span>
      `;
    }

    function render() {
      renderCalendar();
      renderTable();
      renderTodoPanel();
      updateDefaultExportRange();

      document.getElementById("weekBtn").classList.toggle("active", view === "week");
      document.getElementById("monthBtn").classList.toggle("active", view === "month");
      document.getElementById("calendarViewBtn").classList.toggle("active", displayMode === "calendar");
      document.getElementById("tableViewBtn").classList.toggle("active", displayMode === "table");

      calendarPanel.classList.toggle("hidden", displayMode !== "calendar");
      tablePanel.classList.toggle("hidden", displayMode !== "table");
    }

    todoForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = todoInput.value.trim();
      if (!text) return;

      const key = ymd(selected);
      todos[key] = todos[key] || [];
      todos[key].push({ text, done: false, createdAt: Date.now() });
      todoInput.value = "";
      save();
      render();
    });

    todoList.addEventListener("click", (event) => {
      const target = event.target;
      const action = target.dataset.action;
      if (!action) return;

      const key = ymd(selected);
      const index = Number(target.dataset.index);

      if (action === "toggle") {
        todos[key][index].done = target.checked;
      }

      if (action === "delete") {
        todos[key].splice(index, 1);
        if (!todos[key].length) delete todos[key];
      }

      save();
      render();
    });

    tableBody.addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-table-toggle]");
      if (checkbox) {
        const key = checkbox.dataset.tableToggle;
        const index = Number(checkbox.dataset.index);
        todos[key][index].done = checkbox.checked;
        save();
        render();
        return;
      }

      const row = event.target.closest("tr[data-select-date]");
      if (row) {
        selected = parseDateInput(row.dataset.selectDate);
        render();
      }
    });

    document.getElementById("prevBtn").addEventListener("click", () => {
      if (view === "month") current.setMonth(current.getMonth() - 1);
      else current.setDate(current.getDate() - 7);
      render();
    });

    document.getElementById("nextBtn").addEventListener("click", () => {
      if (view === "month") current.setMonth(current.getMonth() + 1);
      else current.setDate(current.getDate() + 7);
      render();
    });

    document.getElementById("weekBtn").addEventListener("click", () => {
      view = "week";
      current = new Date(selected);
      render();
    });

    document.getElementById("monthBtn").addEventListener("click", () => {
      view = "month";
      current = new Date(selected);
      render();
    });

    document.getElementById("calendarViewBtn").addEventListener("click", () => {
      displayMode = "calendar";
      render();
    });

    document.getElementById("tableViewBtn").addEventListener("click", () => {
      displayMode = "table";
      render();
    });

    document.getElementById("exportBtn").addEventListener("click", () => {
      if (typeof XLSX === "undefined") {
        setStatus("Excel 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해주세요.", true);
        return;
      }

      const start = parseDateInput(exportStart.value);
      const end = parseDateInput(exportEnd.value);
      if (!start || !end || start > end) {
        setStatus("올바른 시작일과 종료일을 선택해주세요.", true);
        return;
      }

      const rows = [];
      const cursor = new Date(start);
      while (cursor <= end) {
        const key = ymd(cursor);
        const list = todos[key] || [];
        if (list.length) {
          list.forEach(todo => {
            rows.push({
              "날짜": key,
              "요일": weekday(cursor),
              "할 일": todo.text,
              "완료": todo.done ? "Y" : "N"
            });
          });
        } else {
          rows.push({
            "날짜": key,
            "요일": weekday(cursor),
            "할 일": "",
            "완료": ""
          });
        }
        cursor.setDate(cursor.getDate() + 1);
      }

      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 42 }, { wch: 8 }];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Todo");
      XLSX.writeFile(workbook, `todo_${exportStart.value}_${exportEnd.value}.xlsx`);
      setStatus("Excel 다운로드가 완료되었습니다.");
    });

    excelInput.addEventListener("change", async (event) => {
      const file = event.target.files[0];
      if (!file) return;

      if (typeof XLSX === "undefined") {
        setStatus("Excel 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해주세요.", true);
        event.target.value = "";
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

        const imported = {};
        let count = 0;

        rows.forEach(row => {
          const dateValue = row["날짜"] || row["date"] || row["Date"] || row["DATE"];
          const textValue = row["할 일"] || row["todo"] || row["Todo"] || row["TODO"] || row["내용"];
          const doneValue = row["완료"] || row["done"] || row["Done"] || row["DONE"];

          const dateKey = normalizeDateValue(dateValue);
          const text = String(textValue || "").trim();

          if (!dateKey || !text) return;

          imported[dateKey] = imported[dateKey] || [];
          imported[dateKey].push({
            text,
            done: normalizeDoneValue(doneValue),
            createdAt: Date.now()
          });
          count++;
        });

        if (!count) {
          setStatus("가져올 todo가 없습니다. 날짜와 할 일 컬럼을 확인해주세요.", true);
          return;
        }

        if (importMode.value === "replace") {
          todos = imported;
        } else {
          Object.entries(imported).forEach(([key, list]) => {
            todos[key] = [...(todos[key] || []), ...list];
          });
        }

        save();
        current = new Date(selected);
        render();
        setStatus(`${count}개의 todo를 Excel에서 가져왔습니다.`);
      } catch (error) {
        console.error(error);
        setStatus("Excel 파일을 읽는 중 오류가 발생했습니다.", true);
      } finally {
        event.target.value = "";
      }
    });

    function normalizeDateValue(value) {
      if (value instanceof Date && !isNaN(value)) return ymd(value);

      if (typeof value === "number") {
        const parsed = XLSX.SSF.parse_date_code(value);
        if (!parsed) return "";
        return ymd(new Date(parsed.y, parsed.m - 1, parsed.d));
      }

      const text = String(value || "").trim();
      if (!text) return "";

      const normalized = text.replace(/[./]/g, "-");
      const match = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (!match) return "";

      const [, y, m, d] = match;
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }

    function normalizeDoneValue(value) {
      const text = String(value || "").trim().toLowerCase();
      return ["y", "yes", "true", "1", "완료", "done", "o", "ㅇ"].includes(text);
    }

    function escapeHtml(value) {
      return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }

    render();