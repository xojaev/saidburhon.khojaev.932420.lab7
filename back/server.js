const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '../src')));
app.use('/img', express.static(path.join(__dirname, '../img')));
app.use(express.static(__dirname));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../src', 'lab2.html')));
app.get('/about', (req, res) => res.send('<h1>О себе</h1><p>Привет!</p><a href="/">На главную</a>'));
app.get('/api/status', (req, res) => res.json({ status: 'ok' }));

// --- ВАЛЮТЫ (ЛР 6) ---
const currencyData = { USD: [90, 91, 92], EUR: [98, 99, 100] };
app.get('/api/rates/:currency', (req, res) => {
    const c = req.params.currency.toUpperCase();
    if (currencyData[c]) {
        const rates = currencyData[c];
        res.json({ currency: c, rates, avg: Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(2)) });
    } else res.status(404).json({ error: 'Валюта не поддерживается' });
});

// ==========================================
// БАЗА ДАННЫХ (ТИКЕТЫ ИЗ ЛР 7 + РАСПИСАНИЕ ИЗ ЛР 8)
// ==========================================
const db = new sqlite3.Database('./database.db');

db.serialize(() => {
    // Таблица билетов (ЛР 7)
    db.run(`CREATE TABLE IF NOT EXISTS tickets (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id INTEGER, type TEXT, price REAL, remaining INTEGER)`);
    
    // Таблица расписания (ЛР 8)
    db.run(`CREATE TABLE IF NOT EXISTS schedule (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject TEXT NOT NULL,
        teacher TEXT NOT NULL,
        room TEXT NOT NULL,
        day TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL
    )`);
});

// --- API БИЛЕТОВ (сокращенно) ---
app.get('/api/tickets', (req, res) => db.all("SELECT * FROM tickets", [], (err, rows) => res.json(rows)));

// ==========================================
// API РАСПИСАНИЯ (ЛР 8)
// ==========================================

// 1. GET: Получить расписание (с фильтром по дню)
app.get('/api/schedule', (req, res) => {
    const day = req.query.day;
    let sql = "SELECT * FROM schedule";
    let params = [];
    
    if (day) {
        sql += " WHERE day = ?";
        params.push(day);
    }
    sql += " ORDER BY start_time ASC"; // Сортируем по времени

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// 2. POST: Добавить занятие (с валидацией времени)
app.post('/api/schedule', (req, res) => {
    const { subject, teacher, room, day, start_time, end_time } = req.body;

    // Валидация: все поля заполнены
    if (!subject || !teacher || !room || !day || !start_time || !end_time) {
        return res.status(400).json({ error: "Все поля обязательны" });
    }

    // Валидация: start < end (сравнение строк работает для формата HH:MM)
    if (start_time >= end_time) {
        return res.status(400).json({ error: "Время начала должно быть раньше времени окончания" });
    }

    // Проверка на пересечение времени (базовая)
    db.get("SELECT * FROM schedule WHERE day = ? AND room = ? AND ((start_time < ? AND end_time > ?) OR (start_time < ? AND end_time > ?))", 
    [day, room, end_time, start_time, end_time, start_time], (err, row) => {
        if (row) return res.status(400).json({ error: "В это время аудитория занята другим предметом!" });

        const sql = `INSERT INTO schedule (subject, teacher, room, day, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)`;
        db.run(sql, [subject, teacher, room, day, start_time, end_time], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, message: "Занятие добавлено" });
        });
    });
});

// 3. PUT: Обновить занятие (например, перенести кабинет)
app.put('/api/schedule/:id', (req, res) => {
    const { subject, teacher, room, day, start_time, end_time } = req.body;
    const id = req.params.id;

    if (start_time >= end_time) return res.status(400).json({ error: "Неверное время" });

    const sql = `UPDATE schedule SET subject=?, teacher=?, room=?, day=?, start_time=?, end_time=? WHERE id=?`;
    db.run(sql, [subject, teacher, room, day, start_time, end_time, id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Занятие обновлено" });
    });
});

// 4. DELETE: Удалить занятие
app.delete('/api/schedule/:id', (req, res) => {
    db.run("DELETE FROM schedule WHERE id = ?", [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Занятие удалено" });
    });
});

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));