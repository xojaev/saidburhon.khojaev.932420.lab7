document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api/schedule';
    let currentDay = 'Понедельник';

    const grid = document.getElementById('schedule-grid');
    const modal = document.getElementById('class-modal');
    const form = document.getElementById('class-form');
    const modalTitle = document.getElementById('modal-title');
    const addBtn = document.getElementById('add-class-btn');
    const closeBtn = document.getElementById('close-modal');
    const tabs = document.querySelectorAll('.tab');

    // Генератор цветов для предметов (чтобы один предмет был одного цвета)
    const colors = ['#ff5733', '#33ff57', '#3357ff', '#f333ff', '#ff33a8', '#33fff0'];
    const subjectColors = {};
    function getColor(subject) {
        if (!subjectColors[subject]) {
            subjectColors[subject] = colors[Object.keys(subjectColors).length % colors.length];
        }
        return subjectColors[subject];
    }

    // Загрузка расписания
    async function loadSchedule(day) {
        try {
            const res = await fetch(`${API_URL}?day=${encodeURIComponent(day)}`);
            const data = await res.json();
            renderSchedule(data);
        } catch (err) {
            console.error(err);
        }
    }

    // Отрисовка карточек
    function renderSchedule(data) {
        grid.innerHTML = '';
        if (data.length === 0) {
            grid.innerHTML = '<p>На этот день занятий нет.</p>';
            return;
        }

        data.forEach(item => {
            const card = document.createElement('div');
            card.className = 'schedule-card';
            card.style.borderLeftColor = getColor(item.subject);

            card.innerHTML = `
                <h3>${item.subject}</h3>
                <div class="time">${item.start_time} – ${item.end_time}</div>
                <div class="details">
                    👨‍🏫 ${item.teacher} <br>
                    🚪 Ауд. ${item.room}
                </div>
                <div class="card-actions">
                    <button class="btn-edit" onclick="editClass(${item.id})">Ред.</button>
                    <button class="btn-delete" onclick="deleteClass(${item.id})">Удал.</button>
                </div>
            `;
            grid.appendChild(card);
        });
    }

    // Переключение табов
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentDay = tab.dataset.day;
            loadSchedule(currentDay);
        });
    });

    // Открытие модалки для создания
    addBtn.addEventListener('click', () => {
        form.reset();
        document.getElementById('class-id').value = '';
        document.getElementById('day').value = currentDay;
        modalTitle.textContent = 'Добавить занятие';
        modal.showModal();
    });

    // Закрытие модалки
    closeBtn.addEventListener('click', () => modal.close());

    // Сохранение (Создание или Обновление)
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('class-id').value;
        const payload = {
            subject: document.getElementById('subject').value,
            teacher: document.getElementById('teacher').value,
            room: document.getElementById('room').value,
            day: document.getElementById('day').value,
            start_time: document.getElementById('start_time').value,
            end_time: document.getElementById('end_time').value
        };

        const method = id ? 'PUT' : 'POST';
        const url = id ? `${API_URL}/${id}` : API_URL;

        try {
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            if (!res.ok) throw new Error(result.error);

            modal.close();
            loadSchedule(currentDay);
        } catch (err) {
            alert('Ошибка: ' + err.message);
        }
    });

    // Удаление
    window.deleteClass = async (id) => {
        if (!confirm('Удалить занятие?')) return;
        try {
            await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
            loadSchedule(currentDay);
        } catch (err) {
            alert('Ошибка удаления');
        }
    };

    // Редактирование
    window.editClass = async (id) => {
        // Для простоты берем данные из текущего массива (в реальном проекте лучше запросить GET /api/schedule/:id)
        const res = await fetch(`${API_URL}?day=${currentDay}`);
        const data = await res.json();
        const item = data.find(x => x.id === id);
        
        if (item) {
            document.getElementById('class-id').value = item.id;
            document.getElementById('subject').value = item.subject;
            document.getElementById('teacher').value = item.teacher;
            document.getElementById('room').value = item.room;
            document.getElementById('day').value = item.day;
            document.getElementById('start_time').value = item.start_time;
            document.getElementById('end_time').value = item.end_time;
            
            modalTitle.textContent = 'Редактировать занятие';
            modal.showModal();
        }
    };

    // Первичная загрузка
    loadSchedule(currentDay);
});