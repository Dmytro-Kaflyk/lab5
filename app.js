(function () {
  "use strict";

  var API_BASE = "https://jsonplaceholder.typicode.com/todos";

  /** @type {{ id: number, title: string, completed: boolean, userId?: number }[]} */
  var todos = [];
  var filterMode = "all"; // all | active | completed
  var searchQuery = "";

  var els = {
    list: document.getElementById("todo-list"),
    form: document.getElementById("add-form"),
    newTitle: document.getElementById("new-title"),
    search: document.getElementById("search"),
    loading: document.getElementById("loading"),
    status: document.getElementById("status"),
    empty: document.getElementById("empty"),
    filterBtns: document.querySelectorAll(".filter-btn"),
  };

  /**
   * @param {Function} fn
   * @param {number} waitMs
   */
  function debounce(fn, waitMs) {
    var t = null;
    return function () {
      var ctx = this;
      var args = arguments;
      if (t !== null) clearTimeout(t);
      t = setTimeout(function () {
        t = null;
        fn.apply(ctx, args);
      }, waitMs);
    };
  }

  function setStatus(message) {
    els.status.textContent = message || "";
  }

  function setLoading(show) {
    els.loading.hidden = !show;
  }

  function getFilteredTodos() {
    var byFilter = todos.filter(function (t) {
      if (filterMode === "active") return !t.completed;
      if (filterMode === "completed") return t.completed;
      return true;
    });
    var q = searchQuery.trim().toLowerCase();
    if (!q) return byFilter;
    return byFilter.filter(function (t) {
      return (t.title || "").toLowerCase().indexOf(q) !== -1;
    });
  }

  function render() {
    var items = getFilteredTodos();
    els.list.innerHTML = "";

    items.forEach(function (todo) {
      var li = document.createElement("li");
      li.className = "todo-item" + (todo.completed ? " is-done" : "");
      li.dataset.id = String(todo.id);

      var check = document.createElement("input");
      check.type = "checkbox";
      check.className = "todo-check";
      check.checked = todo.completed;
      check.setAttribute("aria-label", "Позначити як виконане");
      check.addEventListener("change", function () {
        toggleTodo(todo.id, check.checked);
      });

      var span = document.createElement("span");
      span.className = "todo-title";
      span.textContent = todo.title;

      var del = document.createElement("button");
      del.type = "button";
      del.className = "btn-icon";
      del.setAttribute("aria-label", "Видалити завдання");
      del.textContent = "×";
      del.addEventListener("click", function () {
        removeTodo(todo.id);
      });

      li.appendChild(check);
      li.appendChild(span);
      li.appendChild(del);
      els.list.appendChild(li);
    });

    els.empty.hidden = items.length > 0;
  }

  function fetchTodos() {
    setLoading(true);
    setStatus("");
    fetch(API_BASE + "?_limit=30")
      .then(function (res) {
        if (!res.ok) throw new Error("Не вдалося завантажити завдання");
        return res.json();
      })
      .then(function (data) {
        todos = Array.isArray(data) ? data : [];
        render();
      })
      .catch(function (err) {
        setStatus(err.message || "Помилка мережі");
        todos = [];
        render();
      })
      .finally(function () {
        setLoading(false);
      });
  }

  /**
   * @param {string} title
   * @param {(err?: Error) => void} [cb]
   */
  function addTodo(title, cb) {
    var payload = {
      title: title.trim(),
      completed: false,
      userId: 1,
    };
    fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Не вдалося створити завдання");
        return res.json();
      })
      .then(function (created) {
        todos.unshift({
          id: created.id,
          title: created.title,
          completed: !!created.completed,
          userId: created.userId,
        });
        render();
        if (cb) cb();
      })
      .catch(function (err) {
        setStatus(err.message || "Помилка при додаванні");
        if (cb) cb(err);
      });
  }

  /**
   * @param {number} id
   * @param {boolean} completed
   */
  function toggleTodo(id, completed) {
    var idx = todos.findIndex(function (t) {
      return t.id === id;
    });
    if (idx === -1) return;
    var previousCompleted = todos[idx].completed;
    todos[idx] = Object.assign({}, todos[idx], { completed: completed });
    render();

    fetch(API_BASE + "/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: completed }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Не вдалося оновити завдання");
        setStatus("");
      })
      .catch(function () {
        todos[idx] = Object.assign({}, todos[idx], { completed: previousCompleted });
        setStatus("Не вдалося синхронізувати зміну. Спробуйте ще раз.");
        render();
      });
  }

  /**
   * @param {number} id
   */
  function removeTodo(id) {
    var backup = todos.slice();
    todos = todos.filter(function (t) {
      return t.id !== id;
    });
    render();

    fetch(API_BASE + "/" + id, { method: "DELETE" })
      .then(function (res) {
        if (!res.ok) throw new Error("Не вдалося видалити");
        setStatus("");
      })
      .catch(function () {
        todos = backup;
        setStatus("Не вдалося видалити на сервері. Список відновлено.");
        render();
      });
  }

  var debouncedSearch = debounce(function (value) {
    searchQuery = value;
    render();
  }, 300);

  els.search.addEventListener("input", function () {
    debouncedSearch(els.search.value);
  });

  els.filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var mode = btn.getAttribute("data-filter");
      if (!mode) return;
      filterMode = mode;
      els.filterBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      render();
    });
  });

  els.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = els.newTitle.value;
    if (!title || !title.trim()) return;
    setStatus("");
    addTodo(title, function (err) {
      if (!err) els.newTitle.value = "";
    });
  });

  fetchTodos();
})();
