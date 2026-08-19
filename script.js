class DailyHub {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('dailyHubUser'));
        this.notes = JSON.parse(localStorage.getItem('dailyHubNotes') || '[]');
        this.events = JSON.parse(localStorage.getItem('dailyHubEvents') || '[]');
        this.noteContent = document.querySelector('#notes textarea');
        this.init();
    }

    init() {
        document.querySelectorAll('.nav-btn').forEach(button => {
            button.addEventListener('click', () => this.switchTab(button.getAttribute('onclick').match(/'([^']+)'/)[1]));
        });
        this.get('login-button').addEventListener('click', () => this.login(false));
        this.get('signup-button').addEventListener('click', () => this.login(true));
        document.querySelectorAll('#logout-button').forEach(button => button.addEventListener('click', () => this.logout()));
        this.get('add-note-button').addEventListener('click', () => this.addNote());
        document.querySelectorAll('#add-event-button').forEach(button => button.addEventListener('click', () => this.addEvent()));
        this.renderNotes();
        this.renderEvents();
        this.updateProfile();
    }

    get(id) {
        return document.getElementById(id);
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-content').forEach(tab => tab.classList.toggle('active', tab.id === tabName));
        document.querySelectorAll('.nav-btn').forEach(button => {
            button.classList.toggle('active', button.getAttribute('onclick').includes(`'${tabName}'`));
        });
    }

    login(isSignup) {
        const username = this.get('username').value.trim();
        const email = this.get('email').value.trim();
        const password = this.get('password').value;
        if (!username || !email || !password) return alert('Please fill in all fields.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert('Please enter a valid email.');
        if (isSignup && password.length < 6) return alert('Password must be at least 6 characters.');
        this.currentUser = { username, email };
        localStorage.setItem('dailyHubUser', JSON.stringify(this.currentUser));
        this.get('auth-section').classList.add('hidden');
        this.updateProfile();
        this.get('password').value = '';
    }

    logout() {
        localStorage.removeItem('dailyHubUser');
        this.currentUser = null;
        this.get('auth-section').classList.remove('hidden');
        this.get('profile-section').classList.add('hidden');
    }

    updateProfile() {
        const profile = this.get('profile-section');
        if (!this.currentUser) {
            profile.classList.add('hidden');
            return;
        }
        profile.classList.remove('hidden');
        this.get('auth-section').classList.add('hidden');
        this.get('profile-username').textContent = this.currentUser.username;
        this.get('profile-email').textContent = this.currentUser.email;
        this.updateStats();
    }

    addNote() {
        if (!this.currentUser) return alert('Please login first.');
        const title = this.get('note-title').value.trim();
        const content = this.noteContent.value.trim();
        if (!title || !content) return alert('Please enter a note title and content.');
        this.notes.unshift({ id: Date.now(), title, content, created: new Date().toLocaleString() });
        this.get('note-title').value = '';
        this.noteContent.value = '';
        this.save();
        this.renderNotes();
    }

    renderNotes() {
        const list = this.get('notes-list');
        if (!list) return;
        list.innerHTML = this.notes.length ? this.notes.map(note => `
            <article class="note-item"><h4>${this.escape(note.title)}</h4>
            <p>${this.escape(note.content)}</p><small>${note.created}</small>
            <button class="btn btn-danger" data-note-id="${note.id}">Delete</button></article>`).join('') : '<p>No notes yet.</p>';
        list.querySelectorAll('[data-note-id]').forEach(button => button.addEventListener('click', () => {
            this.notes = this.notes.filter(note => note.id !== Number(button.dataset.noteId));
            this.save();
            this.renderNotes();
        }));
    }

    addEvent() {
        if (!this.currentUser) return alert('Please login first.');
        const title = this.get('event-title').value.trim();
        const date = this.get('event-datetime').value;
        const category = document.querySelector('#events select#event-category')?.value || 'other';
        if (!title || !date) return alert('Please enter an event title and date.');
        this.events.unshift({ id: Date.now(), title, date, category });
        this.get('event-title').value = '';
        this.get('event-datetime').value = '';
        this.save();
        this.renderEvents();
    }

    renderEvents() {
        const list = this.get('events-list');
        if (!list) return;
        list.innerHTML = this.events.length ? this.events.map(event => `
            <article class="event-item ${this.escape(event.category)}"><h4>${this.escape(event.title)}</h4>
            <p>${new Date(event.date).toLocaleString()} (${this.escape(event.category)})</p>
            <button class="btn btn-danger" data-event-id="${event.id}">Delete</button></article>`).join('') : '<p>No events yet.</p>';
        list.querySelectorAll('[data-event-id]').forEach(button => button.addEventListener('click', () => {
            this.events = this.events.filter(event => event.id !== Number(button.dataset.eventId));
            this.save();
            this.renderEvents();
        }));
    }

    save() {
        localStorage.setItem('dailyHubNotes', JSON.stringify(this.notes));
        localStorage.setItem('dailyHubEvents', JSON.stringify(this.events));
        this.updateStats();
    }

    updateStats() {
        this.get('notes-count').textContent = this.notes.length;
        this.get('events-count').textContent = this.events.length;
    }

    escape(value) {
        return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    }
}

let app;
function navigateTo(tabName) {
    app?.switchTab(tabName);
}
document.addEventListener('DOMContentLoaded', () => { app = new DailyHub(); });
