/* 오토프레시 AutoFresh — 회원가입 · 로그인 (Supabase)
   프론트에는 publishable(anon) 키만 사용합니다. service_role 키는 절대 넣지 않습니다. */
(function () {
  "use strict";

  var SB_URL = "https://pepixaqmchgdjxipbxmd.supabase.co";
  var SB_KEY = "sb_publishable_gEpu0PTS3_kyOE_vhHXBlw_ysKr7lay";

  var sb = null;
  if (window.supabase && window.supabase.createClient) {
    sb = window.supabase.createClient(SB_URL, SB_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }

  var state = { role: null, name: null, company: null, email: null };

  /* ---------------- helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function toast(msg, kind) {
    var t = $("#toast");
    if (!t) { return; }
    t.textContent = msg;
    t.className = "toast on" + (kind ? " " + kind : "");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.className = "toast"; }, 3800);
  }
  function digits(v) { return String(v || "").replace(/[^0-9]/g, ""); }

  var MSG = {
    required: "필수 항목을 모두 입력해 주세요.",
    email: "아이디는 이메일 형식으로 입력해 주세요. (예: name@example.com)",
    pass: "비밀번호는 8자 이상으로 입력해 주세요.",
    pass2: "비밀번호가 서로 다릅니다.",
    name: "이름을 입력해 주세요.",
    birth: "생년월일은 8자리(YYYYMMDD)로 정확히 입력해 주세요.",
    phone: "휴대폰번호는 010-0000-0000 형식으로 입력해 주세요.",
    biz: "사업자등록번호 10자리 숫자를 입력해 주세요.",
    bizsum: "사업자등록번호가 올바르지 않습니다. 국세청 홈택스에서 번호를 다시 확인해 주세요.",
    agree: "이용약관과 개인정보 수집·이용에 동의해 주세요."
  };

  function validEmail(v) { return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(v || "").trim()); }
  function validPhone(v) { return /^010-\d{4}-\d{4}$/.test(String(v || "").trim()); }
  function validBirth(v) {
    var d = digits(v);
    if (d.length !== 8) { return false; }
    var y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
    if (y < 1900 || m < 1 || m > 12 || day < 1) { return false; }
    var dt = new Date(y, m - 1, day);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) { return false; }
    var now = new Date();
    if (dt > now) { return false; }
    return true;
  }
  /* 대한민국 사업자등록번호 가중치 체크섬 (1,3,7,1,3,7,1,3,5 + 9번째 자리 carry) */
  function validBiz(v) {
    var d = digits(v);
    if (d.length !== 10) { return false; }
    var w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
    var sum = 0;
    for (var i = 0; i < 9; i++) { sum += w[i] * (+d[i]); }
    sum += Math.floor((+d[8]) * 5 / 10);
    return ((10 - (sum % 10)) % 10) === (+d[9]);
  }

  /* ---------------- gate ---------------- */
  function buildGates() {
    $$("[data-gate]").forEach(function (sec) {
      var wrap = sec.querySelector(".wrap");
      if (!wrap || wrap.querySelector(".gate-card")) { return; }
      var head = wrap.querySelector(".sec-head");
      var body = document.createElement("div");
      body.className = "gate-body";
      Array.prototype.slice.call(wrap.children).forEach(function (ch) {
        if (ch !== head) { body.appendChild(ch); }
      });
      var card = document.createElement("div");
      card.className = "gate-card";
      card.innerHTML =
        '<div class="gate-ico" aria-hidden="true">🔒</div>' +
        '<h3>회원 전용 실무 도구</h3>' +
        '<p>무료 회원가입 후 <b>즉시</b> 이용할 수 있습니다. 발주서·송장 변환기, 대량발주 업로드, 웹 시트 에디터, 수익 계산기 2종, CS 자동 응대까지 전부 무료입니다.</p>' +
        '<div class="gate-btns">' +
        '<button type="button" class="btn primary" data-open-auth="farm">🚜 농가 회원가입</button>' +
        '<button type="button" class="btn dark" data-open-auth="seller">🛒 셀러 회원가입</button>' +
        '<button type="button" class="btn ghost" data-open-auth="login">🔐 로그인</button>' +
        "</div>" +
        '<p class="gate-fine">가입비·이용료 0원 · 입력하신 발주·송장 데이터는 서버로 전송되지 않습니다.</p>';
      wrap.appendChild(card);
      wrap.appendChild(body);
    });
  }

  function setLocked(locked) {
    document.body.classList.toggle("gate-locked", !!locked);
    document.body.classList.remove("auth-pending");
    $$("[data-gate]").forEach(function (s) { s.classList.toggle("is-locked", !!locked); });
  }

  /* ---------------- auth UI ---------------- */
  function paint() {
    var logged = !!state.email;
    $$('[data-auth="out"]').forEach(function (el) { el.hidden = logged; });
    $$('[data-auth="in"]').forEach(function (el) { el.hidden = !logged; });
    var nm = $("#authName");
    if (nm) { nm.textContent = state.name || (state.email || "").split("@")[0]; }
    var badge = $("#authRole");
    if (badge) {
      badge.textContent = state.role === "farm" ? "농가 회원" : state.role === "seller" ? "셀러 회원" : "회원";
      badge.className = "role-badge " + (state.role === "farm" ? "is-farm" : "is-seller");
    }
    var co = $("#authCompany");
    if (co) { co.textContent = state.company || ""; co.hidden = !state.company; }
    setLocked(!logged);
    if (logged && state.role) {
      var btn = $('.sw-btn[data-view="' + (state.role === "farm" ? "farm" : "seller") + '"]');
      if (btn && !btn.classList.contains("is-on")) { btn.click(); }
    }
  }

  function applyUser(user, profile) {
    if (!user) {
      state = { role: null, name: null, company: null, email: null };
      paint();
      return;
    }
    var meta = user.user_metadata || {};
    state = {
      email: user.email || "",
      role: (profile && profile.role) || meta.role || null,
      name: (profile && profile.full_name) || meta.full_name || "",
      company: (profile && profile.company_name) || meta.company_name || ""
    };
    paint();
  }

  async function loadProfile(user) {
    if (!user || !sb) { return null; }
    try {
      var res = await sb.from("autofresh_profiles").select("role,full_name,company_name").eq("id", user.id).maybeSingle();
      return res.error ? null : res.data;
    } catch (e) { return null; }
  }

  async function restore() {
    if (!sb) {
      document.body.classList.remove("auth-pending");
      setLocked(true);
      toast("로그인 모듈을 불러오지 못했습니다. 새로고침해 주세요.", "err");
      return;
    }
    try {
      var res = await sb.auth.getSession();
      var user = res && res.data ? res.data.session && res.data.session.user : null;
      if (user) {
        var prof = await loadProfile(user);
        applyUser(user, prof);
      } else {
        applyUser(null);
      }
    } catch (e) {
      applyUser(null);
    }
  }

  /* ---------------- modal ---------------- */
  var modal = null, mode = "signup", role = "seller", busy = false;

  function openAuth(nextMode, nextRole) {
    if (!modal) { return; }
    mode = nextMode || "login";
    if (nextRole) { role = nextRole; }
    setMode(mode);
    modal.hidden = false;
    document.body.classList.add("auth-modal-open");
    var focusEl = mode === "login" ? $("#liEmail") : $("#suEmail");
    setTimeout(function () { if (focusEl) { focusEl.focus(); } }, 30);
  }
  function closeAuth() {
    if (!modal) { return; }
    modal.hidden = true;
    document.body.classList.remove("auth-modal-open");
    setMsg("");
  }
  function setMode(m) {
    mode = m;
    $$("[data-pane]").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== m; });
    $$("[data-auth-mode]").forEach(function (b) {
      var on = b.getAttribute("data-auth-mode") === m;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    setMsg("");
  }
  function setRole(r) {
    role = r;
    $$("[data-role-tab]").forEach(function (b) {
      var on = b.getAttribute("data-role-tab") === r;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var hint = $("#roleHint");
    if (hint) {
      hint.innerHTML = r === "farm"
        ? "🌱 <b>농가 전형</b> — 산지에서 직접 재배·출하하시는 분. 발주서 양식 그대로 받고, 수확 사진만 보내면 상세페이지·릴스 소스를 무료로 만들어 드립니다."
        : "🏪 <b>셀러 전형</b> — 온라인에서 판매하시는 분. 발주서·송장 변환, 대량발주 업로드, 수익 계산기, CS 자동 응대를 바로 쓰실 수 있습니다.";
    }
  }
  function setMsg(text, kind) {
    var box = document.getElementById(mode === "login" ? "authMsgLogin" : "authMsgSignup");
    var other = document.getElementById(mode === "login" ? "authMsgSignup" : "authMsgLogin");
    if (other) { other.className = "auth-msg"; other.textContent = ""; }
    if (!box) { return; }
    box.textContent = text || "";
    box.className = "auth-msg" + (text ? " show " + (kind || "") : "");
  }

  function fieldError(input, msg) {
    if (!input) { return; }
    input.classList.toggle("is-bad", !!msg);
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (msg) { setMsg(msg, "err"); }
  }

  function collectSignup() {
    var email = ($("#suEmail") || {}).value || "";
    var pass = ($("#suPass") || {}).value || "";
    var pass2 = ($("#suPass2") || {}).value || "";
    var name = ($("#suName") || {}).value || "";
    var birth = ($("#suBirth") || {}).value || "";
    var phone = ($("#suPhone") || {}).value || "";
    var biz = ($("#suBiz") || {}).value || "";
    var company = ($("#suCompany") || {}).value || "";
    var agree = $("#suAgree");

    var checks = [
      [$("#suEmail"), !email.trim() || !validEmail(email), MSG.email],
      [$("#suPass"), pass.length < 8, MSG.pass],
      [$("#suPass2"), pass2 !== pass || !pass2, MSG.pass2],
      [$("#suName"), !name.trim(), MSG.name],
      [$("#suBirth"), !validBirth(birth), MSG.birth],
      [$("#suPhone"), !validPhone(phone), MSG.phone],
      [$("#suBiz"), !validBiz(biz), validBiz(biz) === false && digits(biz).length === 10 ? MSG.bizsum : MSG.biz]
    ];
    for (var i = 0; i < checks.length; i++) {
      if (checks[i][1]) {
        fieldError(checks[i][0], checks[i][2]);
        if (checks[i][0]) { checks[i][0].focus(); }
        return null;
      }
      fieldError(checks[i][0], "");
    }
    if (agree && !agree.checked) { setMsg(MSG.agree, "err"); agree.focus(); return null; }
    setMsg("");
    return {
      email: email.trim(), password: pass, name: name.trim(),
      birth: digits(birth), phone: phone.trim(), biz: digits(biz),
      company: company.trim(), role: role
    };
  }

  async function doSignup(ev) {
    ev.preventDefault();
    if (busy || !sb) { return; }
    var f = collectSignup();
    if (!f) { return; }
    busy = true;
    setMsg("가입 처리 중입니다…", "info");
    try {
      var res = await sb.auth.signUp({
        email: f.email,
        password: f.password,
        options: {
          data: {
            role: f.role, full_name: f.name, birth_date: f.birth,
            phone: f.phone, biz_number: f.biz, company_name: f.company
          }
        }
      });
      if (res.error) {
        setMsg(signupError(res.error), "err");
        busy = false;
        return;
      }
      var user = res.data && (res.data.user || (res.data.session && res.data.session.user));
      if (!res.data.session) {
        setMsg("가입 신청이 접수되었습니다. 이메일로 온 인증 링크를 누른 뒤 로그인해 주세요.", "info");
        busy = false;
        return;
      }
      if (user) {
        var ins = await sb.from("autofresh_profiles").upsert({
          id: user.id, role: f.role, login_id: f.email, full_name: f.name,
          birth_date: f.birth, phone: f.phone, biz_number: f.biz,
          company_name: f.company || null
        }, { onConflict: "id" });
        if (ins.error) {
          console.warn("profile save failed", ins.error.message);
        }
        var prof = await loadProfile(user);
        applyUser(user, prof || {
          role: f.role, full_name: f.name, company_name: f.company || null
        });
      }
      closeAuth();
      resetSignupForm();
      toast((f.role === "farm" ? "농가" : "셀러") + " 회원가입이 완료되었습니다. 모든 실무 도구가 열렸습니다.", "ok");
    } catch (e) {
      setMsg("가입 중 문제가 발생했습니다: " + (e && e.message ? e.message : e), "err");
    }
    busy = false;
  }

  function signupError(err) {
    var m = (err && err.message) || "";
    if (/already registered|already exists|User already/i.test(m)) { return "이미 가입된 아이디(이메일)입니다. 로그인해 주세요."; }
    if (/Password should be/i.test(m)) { return "비밀번호가 너무 짧습니다. 8자 이상으로 입력해 주세요."; }
    if (/rate limit|too many/i.test(m)) { return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."; }
    if (/invalid.*email|Unable to validate email/i.test(m)) { return "이메일 형식이 올바르지 않습니다."; }
    return "가입에 실패했습니다: " + m;
  }
  function loginError(err) {
    var m = (err && err.message) || "";
    if (/Invalid login credentials/i.test(m)) { return "아이디(이메일) 또는 비밀번호가 올바르지 않습니다."; }
    if (/Email not confirmed/i.test(m)) { return "이메일 인증이 아직 완료되지 않았습니다. 메일함의 인증 링크를 눌러 주세요."; }
    if (/rate limit|too many/i.test(m)) { return "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."; }
    return "로그인에 실패했습니다: " + m;
  }

  async function doLogin(ev) {
    ev.preventDefault();
    if (busy || !sb) { return; }
    var email = (($("#liEmail") || {}).value || "").trim();
    var pass = ($("#liPass") || {}).value || "";
    if (!validEmail(email)) { setMsg(MSG.email, "err"); if ($("#liEmail")) { $("#liEmail").focus(); } return; }
    if (!pass) { setMsg(MSG.pass, "err"); if ($("#liPass")) { $("#liPass").focus(); } return; }
    busy = true;
    setMsg("로그인 중입니다…", "info");
    try {
      var res = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (res.error) { setMsg(loginError(res.error), "err"); busy = false; return; }
      var user = res.data.user;
      var prof = await loadProfile(user);
      applyUser(user, prof);
      closeAuth();
      toast((prof && prof.full_name ? prof.full_name + "님, " : "") + "로그인되었습니다. 모든 도구가 열렸습니다.", "ok");
    } catch (e) {
      setMsg("로그인 중 문제가 발생했습니다: " + (e && e.message ? e.message : e), "err");
    }
    busy = false;
  }

  async function doLogout() {
    if (!sb) { return; }
    await sb.auth.signOut();
    applyUser(null);
    toast("로그아웃되었습니다.");
  }

  function resetSignupForm() {
    ["suPass", "suPass2", "suName", "suBirth", "suPhone", "suBiz", "suCompany"].forEach(function (id) {
      var el = document.getElementById(id); if (el) { el.value = ""; }
    });
    var a = $("#suAgree"); if (a) { a.checked = false; }
    var em = $("#suEmail"); if (em) { em.value = ""; }
  }

  /* ---------------- input masks ---------------- */
  function maskPhone(el) {
    el.addEventListener("input", function () {
      var d = digits(el.value).slice(0, 11);
      var out = d;
      if (d.length > 3 && d.length <= 7) { out = d.slice(0, 3) + "-" + d.slice(3); }
      else if (d.length > 7) { out = d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7); }
      el.value = out;
    });
  }
  function maskBiz(el) {
    el.addEventListener("input", function () {
      var d = digits(el.value).slice(0, 10);
      el.value = d.length > 5 ? d.slice(0, 3) + "-" + d.slice(3, 5) + "-" + d.slice(5) : d;
    });
  }

  /* ---------------- boot ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    modal = $("#authModal");
    buildGates();

    document.addEventListener("click", function (ev) {
      var t = ev.target.closest ? ev.target.closest("[data-open-auth]") : null;
      if (t) {
        ev.preventDefault();
        var kind = t.getAttribute("data-open-auth");
        if (kind === "login") { openAuth("login"); }
        else { setRole(kind); openAuth("signup", kind); }
        return;
      }
      var m = ev.target.closest ? ev.target.closest("[data-auth-mode]") : null;
      if (m) { ev.preventDefault(); setMode(m.getAttribute("data-auth-mode")); return; }
      var r = ev.target.closest ? ev.target.closest("[data-role-tab]") : null;
      if (r) { ev.preventDefault(); setRole(r.getAttribute("data-role-tab")); return; }
      if (ev.target.closest && ev.target.closest("[data-auth-close]")) { closeAuth(); return; }
      if (ev.target === modal) { closeAuth(); }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && modal && !modal.hidden) { closeAuth(); }
    });

    var suForm = $("#suForm"); if (suForm) { suForm.addEventListener("submit", doSignup); }
    var liForm = $("#liForm"); if (liForm) { liForm.addEventListener("submit", doLogin); }
    var outBtn = $("#authLogout"); if (outBtn) { outBtn.addEventListener("click", doLogout); }

    var ph = $("#suPhone"); if (ph) { maskPhone(ph); }
    var bz = $("#suBiz"); if (bz) { maskBiz(bz); }

    setRole("seller");
    restore();

    if (sb && sb.auth && sb.auth.onAuthStateChange) {
      sb.auth.onAuthStateChange(function (evt, session) {
        if (evt === "SIGNED_OUT") { applyUser(null); }
        else if (evt === "SIGNED_IN" && session && session.user && !state.email) {
          loadProfile(session.user).then(function (p) { applyUser(session.user, p); });
        }
      });
    }
  });
})();
