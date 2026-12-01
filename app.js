/* Практикум «Цифровой след и ИИ» — локальная логика без сервера */
(function () {
  "use strict";

  var DATA = window.PRACTICUM_DATA;
  var STORE_KEY = "df_practicum_v1";

  /* ---------- состояние ---------- */
  function defaults() {
    return {
      participant: "",
      audit: { pre: {}, post: {} },
      auditSaved: { pre: null, post: null },
      tasks: {},
      updated: null
    };
  }

  var state = loadState();

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var base = defaults();
        base.participant = parsed.participant || "";
        base.audit = parsed.audit || base.audit;
        base.audit.pre = base.audit.pre || {};
        base.audit.post = base.audit.post || {};
        base.auditSaved = parsed.auditSaved || base.auditSaved;
        base.tasks = parsed.tasks || {};
        base.updated = parsed.updated || null;
        return base;
      }
    } catch (e) {
      console.warn("Не удалось прочитать сохранение:", e);
    }
    return defaults();
  }

  function saveState() {
    state.updated = new Date().toISOString();
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Не удалось сохранить:", e);
    }
  }

  function taskState(id) {
    if (!state.tasks[id]) state.tasks[id] = {};
    return state.tasks[id];
  }

  /* ---------- утилиты ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function allQuestions() {
    var out = [];
    DATA.audit.blocks.forEach(function (b) {
      b.questions.forEach(function (q) { out.push(q); });
    });
    return out;
  }

  function levelOf(index) {
    if (index < 40) return { name: "высокий риск", cls: "bad" };
    if (index < 70) return { name: "средний риск", cls: "" };
    return { name: "низкий риск", cls: "ok" };
  }

  /* ---------- навигация ---------- */
  function showView(name) {
    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.toggle("active", v.id === "view-" + name);
    });
    document.querySelectorAll(".tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-view") === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- аудит ---------- */
  var auditModeEl;

  function renderAudit() {
    var mode = auditModeEl.value;
    if (!state.audit[mode]) state.audit[mode] = {};
    var answers = state.audit[mode];
    var container = document.getElementById("auditContainer");
    container.innerHTML = "";

    DATA.audit.blocks.forEach(function (block, bi) {
      var card = el("div", "card qblock");
      var h = el("h3", null, (bi + 1) + ". " + block.name);
      card.appendChild(h);

      block.questions.forEach(function (q) {
        var box = el("div", "question");
        box.appendChild(el("p", null, q.id + ". " + q.text));

        q.options.forEach(function (opt) {
          var label = el("label", "option");
          var input = document.createElement("input");
          input.type = "radio";
          input.name = "audit_" + mode + "_" + q.id;
          input.value = String(opt.score);
          input.checked = answers[q.id] === opt.score;
          input.addEventListener("change", function () {
            answers[q.id] = opt.score;
            saveState();
          });
          label.appendChild(input);
          label.appendChild(document.createTextNode(" " + opt.text));
          box.appendChild(label);
        });

        card.appendChild(box);
      });

      container.appendChild(card);
    });

    renderAuditResult(mode);
  }

  function renderAuditResult(mode) {
    var box = document.getElementById("auditResult");
    var saved = state.auditSaved[mode];
    var title = mode === "pre" ? "Аудит «до»" : "Аудит «после»";

    if (!saved) {
      box.className = "card hidden";
      box.innerHTML = "";
      return;
    }

    var lvl = levelOf(saved.index);
    box.className = "card";
    box.innerHTML = "";

    box.appendChild(el("h3", null, title + " — результат"));
    var kpi = el("div", "kpi");

    [
      { label: "Индекс безопасного поведения", val: saved.index + " / 100" },
      { label: "Сумма баллов", val: saved.sum + " из " + DATA.audit.max },
      { label: "«Красных» пунктов", val: String(saved.red) },
      { label: "Уровень", val: lvl.name }
    ].forEach(function (item) {
      var b = el("div", "box");
      b.appendChild(el("div", "muted", item.label));
      var v = el("div", "val", item.val);
      if (item.label === "Уровень") {
        v.innerHTML = '<span class="badge ' + lvl.cls + '">' + item.val + "</span>";
      }
      b.appendChild(v);
      kpi.appendChild(b);
    });

    box.appendChild(kpi);

    var pre = state.auditSaved.pre, post = state.auditSaved.post;
    if (pre && post) {
      var delta = post.index - pre.index;
      var sign = delta > 0 ? "+" : "";
      var note = el("p", null,
        "Изменение индекса: " + pre.index + " → " + post.index +
        " (" + sign + delta + " п.). «Красных» пунктов: " + pre.red + " → " + post.red + ".");
      note.style.marginTop = "12px";
      box.appendChild(note);
    }

    box.appendChild(el("p", "muted",
      "Сохранено: " + new Date(saved.date).toLocaleString("ru-RU")));
  }

  function calculateAudit() {
    var mode = auditModeEl.value;
    var answers = state.audit[mode] || {};
    var qs = allQuestions();
    var missing = qs.filter(function (q) { return answers[q.id] === undefined; });

    if (missing.length) {
      alert("Ответьте на все вопросы. Осталось: " + missing.length + ".");
      return;
    }

    var sum = qs.reduce(function (s, q) { return s + answers[q.id]; }, 0);
    var index = Math.round(sum / DATA.audit.max * 100);
    var red = qs.filter(function (q) { return answers[q.id] === 0; }).length;

    state.auditSaved[mode] = {
      sum: sum,
      index: index,
      red: red,
      level: levelOf(index).name,
      date: new Date().toISOString()
    };
    saveState();
    renderAuditResult(mode);
    renderResults();
  }

  function clearAudit() {
    var mode = auditModeEl.value;
    if (!confirm("Очистить ответы текущего аудита?")) return;
    state.audit[mode] = {};
    state.auditSaved[mode] = null;
    saveState();
    renderAudit();
    renderResults();
  }

  /* ---------- задания ---------- */
  function buildTaskCard(task) {
    var st = taskState(task.id);
    var card = el("div", "card item-card");
    card.id = "task-" + task.id;

    var meta = el("div", "item-meta");
    meta.appendChild(el("span", "badge", task.id));
    meta.appendChild(el("span", "badge", task.block === "A" ? "Блок А" : "Блок Б"));
    meta.appendChild(el("span", "badge", typeLabel(task.type)));
    if (st.done) meta.appendChild(el("span", "badge ok", "выполнено"));
    card.appendChild(meta);

    card.appendChild(el("h3", null, task.title));
    card.appendChild(el("p", null, task.instruction));

    var body = el("div");
    card.appendChild(body);

    var feedback = el("div", "feedback hidden");
    card.appendChild(feedback);

    var actions = el("div", "row");
    actions.style.marginTop = "12px";
    card.appendChild(actions);

    if (task.type === "checklist" || task.type === "practice") {
      buildChecklist(task, st, body, actions, feedback);
    } else if (task.type === "scenario") {
      buildScenario(task, st, body, actions, feedback);
    } else if (task.type === "classification") {
      buildClassification(task, st, body, actions, feedback);
    } else if (task.type === "plan") {
      buildPlan(task, st, body, actions, feedback);
    }

    return card;
  }

  function typeLabel(type) {
    return {
      checklist: "чек-лист",
      practice: "практика",
      scenario: "сценарий",
      classification: "классификация",
      plan: "план"
    }[type] || type;
  }

  function buildChecklist(task, st, body, actions, feedback) {
    if (!Array.isArray(st.checked)) st.checked = [];
    if (!st.answers) st.answers = {};

    task.items.forEach(function (item, i) {
      // пункт-вопрос с вариантами (например, диагностика геометок)
      if (Array.isArray(item.options)) {
        var qbox = el("div", "question");
        qbox.appendChild(el("p", null, item.question));
        item.options.forEach(function (opt) {
          var l = el("label", "option");
          var r = document.createElement("input");
          r.type = "radio";
          r.name = "survey_" + task.id + "_" + i;
          r.value = opt;
          r.checked = st.answers[i] === opt;
          r.addEventListener("change", function () {
            st.answers[i] = opt;
            saveState();
          });
          l.appendChild(r);
          l.appendChild(document.createTextNode(" " + opt));
          qbox.appendChild(l);
        });
        body.appendChild(qbox);
        return;
      }

      // обычный пункт-действие
      var label = el("label", "option");
      var input = document.createElement("input");
      input.type = "checkbox";
      input.checked = st.checked.indexOf(i) !== -1;
      input.addEventListener("change", function () {
        var pos = st.checked.indexOf(i);
        if (input.checked && pos === -1) st.checked.push(i);
        if (!input.checked && pos !== -1) st.checked.splice(pos, 1);
        saveState();
      });
      label.appendChild(input);
      label.appendChild(document.createTextNode(" " + item.text));
      body.appendChild(label);
    });

    var btn = el("button", null, "Сохранить отметки");
    btn.addEventListener("click", function () {
      var answered = Object.keys(st.answers).filter(function (k) {
        return st.answers[k];
      }).length;
      var n = st.checked.length + answered;
      st.done = n > 0;
      saveState();

      feedback.className = "feedback " + (n > 0 ? "ok" : "bad");
      feedback.innerHTML = "";
      feedback.appendChild(el("strong", null,
        "Заполнено " + n + " из " + task.items.length + " пунктов (отмечено действий: " + st.checked.length + ")."));
      feedback.appendChild(el("p", null, task.expected || ""));
      feedback.appendChild(el("p", null, task.explanation || ""));
      updateAllMeta();
      renderResults();
    });
    actions.appendChild(btn);
  }

  function buildScenario(task, st, body, actions, feedback) {
    task.options.forEach(function (opt) {
      var label = el("label", "option");
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "scenario_" + task.id;
      input.value = opt.id;
      input.checked = st.choice === opt.id;
      input.addEventListener("change", function () {
        st.choice = opt.id;
        saveState();
      });
      label.appendChild(input);
      label.appendChild(document.createTextNode(" " + opt.id + ") " + opt.text));
      body.appendChild(label);
    });

    var btn = el("button", null, "Ответить");
    btn.addEventListener("click", function () {
      if (!st.choice) {
        alert("Выберите вариант ответа.");
        return;
      }
      var correct = st.choice === task.correct;
      st.correct = correct;
      st.done = true;
      saveState();

      feedback.className = "feedback " + (correct ? "ok" : "bad");
      feedback.innerHTML = "";
      feedback.appendChild(el("strong", null,
        correct ? "Верно." : "Неверно. Правильный вариант: " + task.correct + "."));
      feedback.appendChild(el("p", null, task.explanation || ""));
      updateAllMeta();
      renderResults();
    });
    actions.appendChild(btn);
  }

  function buildClassification(task, st, body, actions, feedback) {
    if (!st.assign) st.assign = {};
    var rows = [];

    task.items.forEach(function (item) {
      var row = el("div", "class-row");
      row.appendChild(el("div", null, item.id + ". " + item.text));

      var select = document.createElement("select");
      var ph = document.createElement("option");
      ph.value = "";
      ph.textContent = "— выберите —";
      select.appendChild(ph);

      task.categories.forEach(function (cat) {
        var o = document.createElement("option");
        o.value = cat;
        o.textContent = cat;
        select.appendChild(o);
      });

      select.value = st.assign[item.id] || "";
      select.addEventListener("change", function () {
        st.assign[item.id] = select.value;
        saveState();
      });

      var mark = el("span", "badge hidden");
      row.appendChild(select);
      row.appendChild(mark);
      body.appendChild(row);
      rows.push({ item: item, select: select, mark: mark });
    });

    var btn = el("button", null, "Проверить");
    btn.addEventListener("click", function () {
      var answered = task.items.filter(function (it) { return st.assign[it.id]; }).length;
      if (answered < task.items.length) {
        alert("Распределите все пункты. Осталось: " + (task.items.length - answered) + ".");
        return;
      }

      var correctCount = 0;
      rows.forEach(function (r) {
        var right = (task.correct[st.assign[r.item.id]] || []).indexOf(r.item.id) !== -1;
        if (right) correctCount++;
        r.mark.className = "badge " + (right ? "ok" : "bad");
        r.mark.textContent = right ? "верно" : "ошибка";
      });

      var all = correctCount === task.items.length;
      st.correct = all;
      st.correctCount = correctCount;
      st.done = true;
      saveState();

      feedback.className = "feedback " + (all ? "ok" : "bad");
      feedback.innerHTML = "";
      feedback.appendChild(el("strong", null,
        "Верно " + correctCount + " из " + task.items.length + " пунктов."));
      feedback.appendChild(el("p", null, task.explanation || ""));
      updateAllMeta();
      renderResults();
    });
    actions.appendChild(btn);
  }

  function buildPlan(task, st, body, actions, feedback) {
    if (!Array.isArray(st.plan)) st.plan = ["", "", ""];
    if (!Array.isArray(st.when)) st.when = ["", "", ""];

    body.appendChild(el("p", "muted", "Примеры действий: " + task.examples.join("; ") + "."));

    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var row = el("div", "plan-row");

        var input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Действие " + (idx + 1);
        input.value = st.plan[idx] || "";
        input.addEventListener("input", function () {
          st.plan[idx] = input.value;
          saveState();
        });

        var sel = document.createElement("select");
        ["", "сегодня", "на этой неделе", "в выходные"].forEach(function (w) {
          var o = document.createElement("option");
          o.value = w;
          o.textContent = w || "— когда —";
          sel.appendChild(o);
        });
        sel.value = st.when[idx] || "";
        sel.addEventListener("change", function () {
          st.when[idx] = sel.value;
          saveState();
        });

        row.appendChild(input);
        row.appendChild(sel);
        body.appendChild(row);
      })(i);
    }

    var btn = el("button", null, "Сохранить план");
    btn.addEventListener("click", function () {
      var filled = st.plan.filter(function (v) { return String(v).trim().length > 0; }).length;
      st.done = filled >= 1;
      saveState();

      feedback.className = "feedback " + (filled >= 3 ? "ok" : filled > 0 ? "" : "bad");
      feedback.innerHTML = "";
      feedback.appendChild(el("strong", null,
        filled >= 3 ? "План сохранён: " + filled + " действия." :
          "Заполнено " + filled + " из 3. Лучше указать три конкретных действия."));
      feedback.appendChild(el("p", null, task.explanation || ""));
      updateAllMeta();
      renderResults();
    });
    actions.appendChild(btn);
  }

  function renderTasks() {
    var a = document.getElementById("blockAContainer");
    var b = document.getElementById("blockBContainer");
    a.innerHTML = "";
    b.innerHTML = "";

    DATA.tasks.forEach(function (t) {
      var card = buildTaskCard(t);
      if (t.block === "A") a.appendChild(card);
      else b.appendChild(card);
    });

    updateProgress();
  }

  function updateProgress() {
    ["A", "B"].forEach(function (block) {
      var list = DATA.tasks.filter(function (t) { return t.block === block; });
      var done = list.filter(function (t) { return taskState(t.id).done; }).length;
      var node = document.getElementById("block" + block + "Progress");
      if (node) node.textContent = "Выполнено " + done + " из " + list.length + " заданий.";
    });
  }

  function updateAllMeta() {
    // перерисовать бейджи «выполнено» без потери введённых данных
    DATA.tasks.forEach(function (t) {
      var card = document.getElementById("task-" + t.id);
      if (!card) return;
      var meta = card.querySelector(".item-meta");
      if (!meta) return;
      var existing = meta.querySelector(".badge.ok");
      if (taskState(t.id).done && !existing) {
        meta.appendChild(el("span", "badge ok", "выполнено"));
      }
      if (!taskState(t.id).done && existing) {
        existing.remove();
      }
    });
    updateProgress();
  }

  /* ---------- результаты ---------- */
  function renderResults() {
    var box = document.getElementById("resultsContainer");
    box.innerHTML = "";

    var pre = state.auditSaved.pre;
    var post = state.auditSaved.post;
    var doneTasks = DATA.tasks.filter(function (t) { return taskState(t.id).done; }).length;

    var checks = DATA.tasks.filter(function (t) {
      return t.type === "scenario" || t.type === "classification";
    });
    var correct = checks.filter(function (t) {
      var st = state.tasks[t.id];
      return st && st.correct === true;
    }).length;

    var kpi = el("div", "kpi");
    [
      { label: "Участник", val: state.participant || "не указан" },
      { label: "Индекс «до»", val: pre ? pre.index : "—" },
      { label: "Индекс «после»", val: post ? post.index : "—" },
      {
        label: "Изменение",
        val: (pre && post) ? ((post.index - pre.index > 0 ? "+" : "") + (post.index - pre.index)) : "—"
      },
      { label: "Выполнено заданий", val: doneTasks + " из " + DATA.tasks.length },
      { label: "Верных решений", val: correct + " из " + checks.length }
    ].forEach(function (item) {
      var b = el("div", "box");
      b.appendChild(el("div", "muted", item.label));
      b.appendChild(el("div", "val", String(item.val)));
      kpi.appendChild(b);
    });
    box.appendChild(kpi);

    var table = el("table");
    table.style.marginTop = "14px";
    var thead = el("thead");
    var hr = el("tr");
    ["Задание", "Название", "Статус", "Результат"].forEach(function (h) {
      hr.appendChild(el("th", null, h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    var tbody = el("tbody");
    DATA.tasks.forEach(function (t) {
      var st = state.tasks[t.id] || {};
      var tr = el("tr");
      tr.appendChild(el("td", null, t.id));
      tr.appendChild(el("td", null, t.title));
      tr.appendChild(el("td", null, st.done ? "выполнено" : "не выполнено"));

      var res = "—";
      if (t.type === "scenario" || t.type === "classification") {
        if (st.correct === true) res = "верно";
        else if (st.correct === false) res = t.type === "classification"
          ? "верно " + (st.correctCount || 0) + " из " + t.items.length
          : "ошибка";
      } else if (Array.isArray(st.checked)) {
        var answeredSurvey = st.answers ? Object.keys(st.answers).filter(function (k) {
          return st.answers[k];
        }).length : 0;
        res = "заполнено " + (st.checked.length + answeredSurvey) + " из " + t.items.length;
      } else if (Array.isArray(st.plan)) {
        res = "заполнено " + st.plan.filter(function (v) { return String(v).trim(); }).length + " из 3";
      }
      tr.appendChild(el("td", null, res));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    box.appendChild(table);

    if (pre && post) {
      var d = post.index - pre.index;
      var msg = el("p");
      msg.style.marginTop = "14px";
      msg.innerHTML = d > 0
        ? "<strong>Индекс вырос на " + d + " п.</strong> Сравните «красные» пункты: " + pre.red + " → " + post.red + "."
        : d === 0
          ? "<strong>Индекс не изменился.</strong> Проверьте, какие настройки ещё не изменены."
          : "<strong>Индекс снизился на " + Math.abs(d) + " п.</strong> Обсудите с преподавателем, какие ответы изменились.";
      box.appendChild(msg);
    } else {
      box.appendChild(el("p", "muted",
        "Чтобы увидеть динамику, пройдите аудит «до» и «после» и сохраните оба результата."));
    }
  }

  /* ---------- экспорт / импорт ---------- */
  function exportJson() {
    var payload = {
      app: "digital_footprint_practicum",
      version: 1,
      participant: state.participant || "anon",
      exported_at: new Date().toISOString(),
      audit: {
        pre: state.auditSaved.pre,
        post: state.auditSaved.post,
        answers: state.audit
      },
      tasks: state.tasks
    };

    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    a.href = url;
    a.download = "digital_footprint_" + (state.participant || "anon") + "_" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function importJsonFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      var data;
      try {
        data = JSON.parse(e.target.result);
      } catch (err) {
        alert("Не удалось прочитать файл: это не корректный JSON.");
        return;
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        alert("Файл не похож на экспорт практикума.");
        return;
      }

      var hasAudit = data.audit && typeof data.audit === "object";
      var hasTasks = data.tasks && typeof data.tasks === "object";
      if (!hasAudit && !hasTasks) {
        alert("В файле нет данных аудита или заданий.");
        return;
      }

      var hasCurrent = !!(state.updated || state.auditSaved.pre || state.auditSaved.post || Object.keys(state.tasks).length);
      if (hasCurrent && !confirm("Загрузить файл и заменить текущие данные в этом браузере? Текущие несохранённые данные будут потеряны.")) {
        return;
      }

      var next = defaults();
      next.participant = (data.participant && data.participant !== "anon") ? String(data.participant) : "";

      if (hasAudit) {
        var answers = data.audit.answers || {};
        next.audit.pre = (answers.pre && typeof answers.pre === "object") ? answers.pre : {};
        next.audit.post = (answers.post && typeof answers.post === "object") ? answers.post : {};
        next.auditSaved.pre = data.audit.pre || null;
        next.auditSaved.post = data.audit.post || null;
      }

      if (hasTasks) {
        next.tasks = data.tasks;
      }

      next.updated = data.updated || data.exported_at || new Date().toISOString();
      state = next;
      saveState();

      var pid = document.getElementById("participantId");
      if (pid) pid.value = state.participant || "";
      if (auditModeEl) {
        auditModeEl.value = (state.auditSaved.pre && !state.auditSaved.post) ? "post" : "pre";
      }
      renderAudit();
      renderTasks();
      renderResults();

      var who = state.participant || "без номера";
      alert("Данные загружены: участник " + who + ". Можно продолжить работу и снова скачать JSON.");
    };
    reader.readAsText(file, "utf-8");
  }

  /* ---------- сброс ---------- */
  function resetAll() {
    if (!confirm("Удалить все локальные ответы и результаты?")) return;
    state = defaults();
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    document.getElementById("participantId").value = "";
    auditModeEl.value = "pre";
    renderAudit();
    renderTasks();
    renderResults();
  }

  /* ---------- инициализация ---------- */
  function init() {
    auditModeEl = document.getElementById("auditMode");

    var pid = document.getElementById("participantId");
    pid.value = state.participant || "";

    document.getElementById("saveParticipantBtn").addEventListener("click", function () {
      state.participant = pid.value.trim();
      saveState();
      renderResults();
    });

    pid.addEventListener("keydown", function (e) {
      if (e.key === "Enter") document.getElementById("saveParticipantBtn").click();
    });

    document.querySelectorAll(".tab").forEach(function (t) {
      t.addEventListener("click", function () { showView(t.getAttribute("data-view")); });
    });

    document.querySelectorAll("[data-goto]").forEach(function (n) {
      n.addEventListener("click", function () { showView(n.getAttribute("data-goto")); });
    });

    auditModeEl.addEventListener("change", renderAudit);
    document.getElementById("auditCalcBtn").addEventListener("click", calculateAudit);
    document.getElementById("auditClearBtn").addEventListener("click", clearAudit);
    document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
    var importInput = document.getElementById("importJsonInput");
    document.getElementById("importJsonBtn").addEventListener("click", function () { importInput.click(); });
    importInput.addEventListener("change", function () {
      var file = importInput.files && importInput.files[0];
      importJsonFile(file);
      importInput.value = "";
    });
    document.getElementById("resetAllBtn").addEventListener("click", resetAll);

    renderAudit();
    renderTasks();
    renderResults();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
