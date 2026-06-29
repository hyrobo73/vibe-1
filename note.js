const NOTE_STORAGE_KEY = "pastel-class-notes-v1";

const noteListEl = document.getElementById("noteList");
const noteForm = document.getElementById("noteForm");
const noteTitle = document.getElementById("noteTitle");
const noteSubject = document.getElementById("noteSubject");
const noteDate = document.getElementById("noteDate");
const noteContent = document.getElementById("noteContent");
const noteSearch = document.getElementById("noteSearch");
const newNoteBtn = document.getElementById("newNoteBtn");
const deleteNoteBtn = document.getElementById("deleteNoteBtn");

let notes = JSON.parse(localStorage.getItem(NOTE_STORAGE_KEY) || "[]");
let selectedNoteId = null;

function todayYmd() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(today.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function saveNotes() {
  localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(notes));
}

function createNoteId() {
  return `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function resetNoteForm() {
  selectedNoteId = null;
  noteTitle.value = "";
  noteSubject.value = "";
  noteDate.value = todayYmd();
  noteContent.value = "";
  noteTitle.focus();
  renderNotes();
}

function selectNote(id) {
  const note = notes.find((item) => item.id === id);
  if (!note) return;

  selectedNoteId = id;
  noteTitle.value = note.title;
  noteSubject.value = note.subject || "";
  noteDate.value = note.date || todayYmd();
  noteContent.value = note.content || "";
  renderNotes();
}

function deleteSelectedNote() {
  if (!selectedNoteId) {
    resetNoteForm();
    return;
  }

  const note = notes.find((item) => item.id === selectedNoteId);
  const ok = window.confirm(`"${note?.title || "선택한 필기"}"를 삭제할까요?`);
  if (!ok) return;

  notes = notes.filter((item) => item.id !== selectedNoteId);
  saveNotes();
  resetNoteForm();
}

function renderNotes() {
  const keyword = noteSearch.value.trim().toLowerCase();

  const filtered = notes
    .filter((note) => {
      const target = `${note.title} ${note.subject} ${note.date} ${note.content}`.toLowerCase();
      return target.includes(keyword);
    })
    .sort((a, b) => {
      const dateCompare = String(b.date || "").localeCompare(String(a.date || ""));
      if (dateCompare !== 0) return dateCompare;
      return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
    });

  if (!filtered.length) {
    noteListEl.innerHTML = `<li class="empty">저장된 필기가 없습니다.</li>`;
    return;
  }

  noteListEl.innerHTML = filtered.map((note) => `
    <li>
      <button type="button" class="${note.id === selectedNoteId ? "active" : ""}" data-note-id="${note.id}">
        <span class="note-list-title">${escapeNoteHtml(note.title || "제목 없음")}</span>
        <span class="note-list-meta">${escapeNoteHtml(note.subject || "과목 미지정")} · ${escapeNoteHtml(note.date || "날짜 없음")}</span>
      </button>
    </li>
  `).join("");
}

function escapeNoteHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const title = noteTitle.value.trim();
  if (!title) {
    noteTitle.focus();
    return;
  }

  const payload = {
    title,
    subject: noteSubject.value.trim(),
    date: noteDate.value || todayYmd(),
    content: noteContent.value.trim(),
    updatedAt: Date.now()
  };

  if (selectedNoteId) {
    notes = notes.map((note) =>
      note.id === selectedNoteId ? { ...note, ...payload } : note
    );
  } else {
    const newNote = {
      id: createNoteId(),
      createdAt: Date.now(),
      ...payload
    };
    notes.push(newNote);
    selectedNoteId = newNote.id;
  }

  saveNotes();
  renderNotes();
});

noteListEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-note-id]");
  if (!button) return;
  selectNote(button.dataset.noteId);
});

noteSearch.addEventListener("input", renderNotes);
newNoteBtn.addEventListener("click", resetNoteForm);
deleteNoteBtn.addEventListener("click", deleteSelectedNote);

if (!noteDate.value) noteDate.value = todayYmd();
renderNotes();
