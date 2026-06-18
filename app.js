/* ═══════════════════════════════════════════
   스터디링 · app.js
   ═══════════════════════════════════════════ */

// ─────────────────────────────────────────
// DATA STORE (localStorage 기반 — GitHub Pages 영구 저장)
// ─────────────────────────────────────────
const LS_KEY = 'studyring_v1';

let db = {
  users: [],
  studies: [],
  currentUser: null,
  currentStudyId: null
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

/** 현재 db를 localStorage에 저장 */
function saveDB() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      users:   db.users,
      studies: db.studies
    }));
  } catch (e) {
    console.warn('저장 실패', e);
  }
}

/** localStorage에서 db 복원. 데이터가 있으면 true 반환 */
function loadDB() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      db.users   = parsed.users   || [];
      db.studies = parsed.studies || [];
      return true;
    }
  } catch (e) {
    console.warn('복원 실패', e);
  }
  return false;
}

/** 첫 방문 시 데모 데이터 생성 */
function initDemo() {
  db.users = [
    { id: 'demo',  pw: '123456', nick: '데모유저' },
    { id: 'alice', pw: '123456', nick: '앨리스' },
    { id: 'bob',   pw: '123456', nick: '밥' }
  ];
  const s1id = uid();
  db.studies = [
    {
      id:      s1id,
      name:    '고려대 철학 스터디',
      desc:    '법철학과 유가사상을 함께 읽는 스터디입니다.',
      ownerId: 'demo',
      members: ['demo', 'alice'],
      goals: [
        { id: uid(), title: '순자 1~3편 읽기',               due: '2026-06-30', done: false },
        { id: uid(), title: '논쟁으로 보는 한국철학 1장 정리', due: '2026-07-10', done: true  }
      ],
      schedules: [
        { id: uid(), title: '1차 오프라인 모임', date: '2026-06-20', time: '14:00' },
        { id: uid(), title: '2차 온라인 발표',   date: '2026-07-05', time: '19:00' }
      ],
      sessions: [
        { id: uid(), name: '1주차 모임', date: '2026-06-10', attended: ['demo'] }
      ]
    }
  ];
  saveDB();
}

// 초기화: 기존 데이터 없으면 데모 생성
if (!loadDB()) { initDemo(); }

// ─────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────

/** 토스트 메시지 표시 */
function toast(msg, icon = '✅') {
  const el  = document.getElementById('toast');
  const msg_el = document.getElementById('toast-msg');
  el.querySelector('.t-icon').textContent = icon;
  msg_el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// 오버레이 바깥 클릭 시 닫기
document.querySelectorAll('.modal-overlay').forEach(el => {
  el.addEventListener('click', e => {
    if (e.target === el) el.classList.remove('open');
  });
});

// ─────────────────────────────────────────
// AUTH
// ─────────────────────────────────────────

function switchAuthTab(tab) {
  document.getElementById('login-form').classList.toggle('hidden',  tab !== 'login');
  document.getElementById('signup-form').classList.toggle('hidden', tab !== 'signup');
  document.querySelectorAll('.auth-tab').forEach((btn, i) => {
    btn.classList.toggle('active',
      (i === 0 && tab === 'login') || (i === 1 && tab === 'signup')
    );
  });
}

function doLogin() {
  const id   = document.getElementById('login-id').value.trim();
  const pw   = document.getElementById('login-pw').value;
  const user = db.users.find(u => u.id === id && u.pw === pw);
  const err  = document.getElementById('login-err');

  if (!user) { err.style.display = 'block'; return; }
  err.style.display = 'none';
  db.currentUser = user;

  // 초대 링크 경유 로그인 처리
  if (window._afterLoginJoin) {
    const studyId = window._afterLoginJoin;
    window._afterLoginJoin = null;
    window._pendingJoinId  = studyId;
    joinViaLink();
    return;
  }
  enterApp();
}

function doSignup() {
  const id   = document.getElementById('signup-id').value.trim();
  const pw   = document.getElementById('signup-pw').value;
  const nick = document.getElementById('signup-nick').value.trim();
  const err  = document.getElementById('signup-err');

  if (id.length < 4)               { err.textContent = '아이디는 4자 이상이어야 합니다.';     err.style.display = 'block'; return; }
  if (pw.length < 6)               { err.textContent = '비밀번호는 6자 이상이어야 합니다.';   err.style.display = 'block'; return; }
  if (!nick)                        { err.textContent = '닉네임을 입력해주세요.';              err.style.display = 'block'; return; }
  if (db.users.find(u => u.id===id)){ err.textContent = '이미 사용 중인 아이디입니다.';       err.style.display = 'block'; return; }

  err.style.display = 'none';
  const user = { id, pw, nick };
  db.users.push(user);
  saveDB();
  db.currentUser = user;
  toast('회원가입 완료! 환영합니다 🎉');
  enterApp();
}

function doLogout() {
  db.currentUser    = null;
  db.currentStudyId = null;
  document.getElementById('app-screen').style.display  = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
}

function enterApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display  = 'block';
  document.getElementById('user-badge').textContent = db.currentUser.nick;
  document.getElementById('dashboard-greeting').textContent =
    `안녕하세요, ${db.currentUser.nick}님! 👋`;
  renderSidebar();
  showDashboard();
}

// ─────────────────────────────────────────
// NAVIGATION
// ─────────────────────────────────────────

function renderSidebar() {
  const list      = document.getElementById('sidebar-study-list');
  const myStudies = db.studies.filter(s => s.members.includes(db.currentUser.id));

  list.innerHTML = myStudies.length === 0
    ? '<div style="font-size:12px;color:rgba(255,255,255,0.25);padding:8px 12px;">스터디가 없습니다</div>'
    : myStudies.map(s => `
        <div class="study-list-item ${db.currentStudyId === s.id ? 'active' : ''}"
             onclick="showStudy('${s.id}')">
          <span class="name">${s.name}</span>
          <span class="member-count">${s.members.length}명</span>
        </div>`).join('');
}

function showDashboard() {
  db.currentStudyId = null;
  document.getElementById('dashboard').style.display    = 'block';
  document.getElementById('study-detail').style.display = 'none';
  document.querySelectorAll('.sidebar-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('nav-dashboard').classList.add('active');
  renderSidebar();
  renderDashboard();
}

function showStudy(id) {
  db.currentStudyId = id;
  document.getElementById('dashboard').style.display    = 'none';
  document.getElementById('study-detail').style.display = 'block';
  document.querySelectorAll('.sidebar-btn').forEach(b => b.classList.remove('active'));
  renderSidebar();
  renderStudyDetail();
  switchTab('tab-goals');
}

// ─────────────────────────────────────────
// DASHBOARD
// ─────────────────────────────────────────

function renderDashboard() {
  const myStudies = db.studies.filter(s => s.members.includes(db.currentUser.id));
  const allGoals  = myStudies.flatMap(s => s.goals.filter(g => !g.done));
  const allSched  = myStudies.flatMap(s => s.schedules);

  document.getElementById('stat-studies').textContent   = myStudies.length;
  document.getElementById('stat-goals').textContent     = allGoals.length;

  // 이번 주 일정
  const now     = new Date();
  const weekEnd = new Date(); weekEnd.setDate(now.getDate() + 7);
  const thisWk  = allSched.filter(s => {
    const d = new Date(s.date); return d >= now && d <= weekEnd;
  });
  document.getElementById('stat-schedules').textContent = thisWk.length;

  // 최근 목표 (최대 4개)
  const goalsEl = document.getElementById('dash-goals');
  const recent  = allGoals.slice(0, 4);
  goalsEl.innerHTML = recent.length === 0
    ? '<div class="empty-state"><div class="icon">🎯</div><p>등록된 목표가 없습니다</p></div>'
    : recent.map(g => `
        <div class="goal-item">
          <div class="goal-check">○</div>
          <div class="goal-info">
            <div class="goal-title">${g.title}</div>
            <div class="goal-meta">${g.due ? '마감 ' + g.due : '마감일 없음'}</div>
          </div>
        </div>`).join('');

  // 다가오는 일정 (최대 4개)
  const schedEl  = document.getElementById('dash-schedules');
  const upcoming = allSched
    .filter(s => new Date(s.date) >= now)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  schedEl.innerHTML = upcoming.length === 0
    ? '<div class="empty-state"><div class="icon">📅</div><p>등록된 일정이 없습니다</p></div>'
    : upcoming.map(s => {
        const d     = new Date(s.date + 'T00:00:00');
        const month = d.toLocaleString('ko-KR', { month: 'short' });
        const day   = d.getDate();
        return `
          <div class="schedule-item">
            <div class="schedule-date-box">
              <div class="month">${month}</div>
              <div class="day">${day}</div>
            </div>
            <div class="schedule-info">
              <div class="schedule-title">${s.title}</div>
              <div class="schedule-time">${s.time || ''}</div>
            </div>
          </div>`;
      }).join('');
}

// ─────────────────────────────────────────
// STUDY CRUD
// ─────────────────────────────────────────

function getStudy() {
  return db.studies.find(s => s.id === db.currentStudyId);
}

function renderStudyDetail() {
  const study = getStudy(); if (!study) return;
  document.getElementById('detail-name').textContent = study.name;
  document.getElementById('detail-desc').textContent = study.desc || '설명 없음';
  renderGoals();
  renderSchedule();
  renderAttendance();
  renderMembers();
}

function createStudy() {
  const name = document.getElementById('new-study-name').value.trim();
  const desc = document.getElementById('new-study-desc').value.trim();
  if (!name) { toast('스터디 이름을 입력하세요', '⚠️'); return; }

  const study = {
    id:      uid(), name, desc,
    ownerId: db.currentUser.id,
    members: [db.currentUser.id],
    goals: [], schedules: [], sessions: []
  };
  db.studies.push(study);
  saveDB();
  closeModal('modal-create-study');
  document.getElementById('new-study-name').value = '';
  document.getElementById('new-study-desc').value = '';
  toast('스터디가 생성되었습니다! 🎉');
  renderSidebar();
  showStudy(study.id);
}

function openEditStudy() {
  const s = getStudy(); if (!s) return;
  document.getElementById('edit-study-name').value = s.name;
  document.getElementById('edit-study-desc').value = s.desc;
  openModal('modal-edit-study');
}

function saveEditStudy() {
  const s = getStudy(); if (!s) return;
  s.name = document.getElementById('edit-study-name').value.trim() || s.name;
  s.desc = document.getElementById('edit-study-desc').value.trim();
  saveDB();
  closeModal('modal-edit-study');
  toast('스터디 정보가 수정되었습니다');
  renderSidebar();
  renderStudyDetail();
}

function deleteStudy() {
  const s = getStudy(); if (!s) return;
  if (!confirm(`"${s.name}" 스터디를 정말 삭제하시겠습니까?`)) return;
  db.studies = db.studies.filter(st => st.id !== s.id);
  saveDB();
  db.currentStudyId = null;
  toast('스터디가 삭제되었습니다', '🗑️');
  showDashboard();
}

// ─────────────────────────────────────────
// INVITE (GitHub Pages 호환)
// ─────────────────────────────────────────

function copyInviteLink() {
  // location.href 기반으로 생성 → 경로에 저장소 이름이 포함된 GitHub Pages에서도 정확히 동작
  const base = location.href.split('?')[0];
  const link = `${base}?join=${db.currentStudyId}`;

  navigator.clipboard.writeText(link)
    .then(() => toast('초대 링크가 복사되었습니다! 🔗'))
    .catch(() => { prompt('아래 링크를 복사하세요:', link); });
}

function handleJoinLink() {
  const params  = new URLSearchParams(location.search);
  const studyId = params.get('join');
  if (!studyId) return false;

  const study = db.studies.find(s => s.id === studyId);
  const js    = document.getElementById('join-screen');
  js.style.display = 'flex';

  if (!study) {
    document.getElementById('join-study-name').textContent = '유효하지 않은 링크';
    document.getElementById('join-study-desc').textContent = '이 초대 링크는 유효하지 않거나 만료되었습니다.';
  } else {
    document.getElementById('join-study-name').textContent = study.name;
    document.getElementById('join-study-desc').textContent = study.desc || '스터디에 초대되었습니다.';
    window._pendingJoinId = studyId;
  }
  return true;
}

function joinViaLink() {
  const studyId = window._pendingJoinId;
  if (!studyId) { goToLogin(); return; }

  if (!db.currentUser) {
    window._afterLoginJoin = studyId;
    goToLogin();
    return;
  }

  const study = db.studies.find(s => s.id === studyId);
  if (study && !study.members.includes(db.currentUser.id)) {
    study.members.push(db.currentUser.id);
    saveDB();
    toast(`"${study.name}"에 참여했습니다! 🎓`);
  }
  document.getElementById('join-screen').style.display = 'none';
  history.replaceState({}, '', location.pathname);
  enterApp();
  setTimeout(() => showStudy(studyId), 100);
}

function goToLogin() {
  document.getElementById('join-screen').style.display  = 'none';
  document.getElementById('auth-screen').style.display  = 'flex';
}

// ─────────────────────────────────────────
// GOALS
// ─────────────────────────────────────────

function addGoal() {
  const title = document.getElementById('goal-title-input').value.trim();
  const due   = document.getElementById('goal-due-input').value;
  if (!title) { toast('목표 내용을 입력하세요', '⚠️'); return; }

  getStudy().goals.push({ id: uid(), title, due, done: false });
  saveDB();
  closeModal('modal-add-goal');
  document.getElementById('goal-title-input').value = '';
  document.getElementById('goal-due-input').value   = '';
  toast('목표가 추가되었습니다 🎯');
  renderGoals();
  renderDashboard();
}

function toggleGoal(goalId) {
  const s = getStudy(); if (!s) return;
  const g = s.goals.find(g => g.id === goalId);
  if (!g) return;
  g.done = !g.done;
  saveDB();
  toast(g.done ? '목표 완료! ✅' : '목표를 되돌렸습니다');
  renderGoals();
  renderDashboard();
}

function openEditGoal(goalId) {
  const s = getStudy(); if (!s) return;
  const g = s.goals.find(g => g.id === goalId); if (!g) return;
  document.getElementById('edit-goal-id').value    = goalId;
  document.getElementById('edit-goal-title').value = g.title;
  document.getElementById('edit-goal-due').value   = g.due;
  openModal('modal-edit-goal');
}

function saveEditGoal() {
  const id = document.getElementById('edit-goal-id').value;
  const s  = getStudy(); if (!s) return;
  const g  = s.goals.find(g => g.id === id); if (!g) return;
  g.title  = document.getElementById('edit-goal-title').value.trim() || g.title;
  g.due    = document.getElementById('edit-goal-due').value;
  saveDB();
  closeModal('modal-edit-goal');
  toast('목표가 수정되었습니다');
  renderGoals();
}

function deleteGoal(goalId) {
  if (!confirm('이 목표를 삭제하시겠습니까?')) return;
  const s = getStudy();
  s.goals = s.goals.filter(g => g.id !== goalId);
  saveDB();
  toast('목표가 삭제되었습니다', '🗑️');
  renderGoals();
  renderDashboard();
}

function renderGoals() {
  const s  = getStudy(); if (!s) return;
  const el = document.getElementById('goals-list');

  if (!s.goals.length) {
    el.innerHTML = '<div class="empty-state"><div class="icon">🎯</div><p>아직 목표가 없습니다. 목표를 추가해보세요!</p></div>';
    return;
  }
  el.innerHTML = s.goals.map(g => `
    <div class="goal-item">
      <div class="goal-check ${g.done ? 'done' : ''}" onclick="toggleGoal('${g.id}')">
        ${g.done ? '✓' : ''}
      </div>
      <div class="goal-info">
        <div class="goal-title ${g.done ? 'done' : ''}">${g.title}</div>
        <div class="goal-meta">${g.due ? '마감: ' + g.due : '마감일 없음'}</div>
      </div>
      <div class="goal-actions">
        <button class="btn btn-secondary btn-xs" onclick="openEditGoal('${g.id}')">수정</button>
        <button class="btn btn-danger btn-xs"    onclick="deleteGoal('${g.id}')">삭제</button>
      </div>
    </div>`).join('');
}

// ─────────────────────────────────────────
// SCHEDULE
// ─────────────────────────────────────────

function addSchedule() {
  const title = document.getElementById('sched-title-input').value.trim();
  const date  = document.getElementById('sched-date-input').value;
  const time  = document.getElementById('sched-time-input').value;
  if (!title || !date) { toast('제목과 날짜를 입력하세요', '⚠️'); return; }

  getStudy().schedules.push({ id: uid(), title, date, time });
  saveDB();
  closeModal('modal-add-schedule');
  document.getElementById('sched-title-input').value = '';
  document.getElementById('sched-date-input').value  = '';
  document.getElementById('sched-time-input').value  = '';
  toast('일정이 추가되었습니다 📅');
  renderSchedule();
  renderDashboard();
}

function deleteSchedule(id) {
  if (!confirm('이 일정을 삭제하시겠습니까?')) return;
  const s = getStudy();
  s.schedules = s.schedules.filter(sc => sc.id !== id);
  saveDB();
  toast('일정이 삭제되었습니다', '🗑️');
  renderSchedule();
  renderDashboard();
}

function renderSchedule() {
  const s      = getStudy(); if (!s) return;
  const el     = document.getElementById('schedule-list');
  const sorted = [...s.schedules].sort((a, b) => a.date.localeCompare(b.date));

  if (!sorted.length) {
    el.innerHTML = '<div class="empty-state"><div class="icon">📅</div><p>아직 일정이 없습니다.</p></div>';
    return;
  }
  el.innerHTML = sorted.map(sc => {
    const d     = new Date(sc.date + 'T00:00:00');
    const month = d.toLocaleString('ko-KR', { month: 'short' });
    const day   = d.getDate();
    return `
      <div class="schedule-item">
        <div class="schedule-date-box">
          <div class="month">${month}</div>
          <div class="day">${day}</div>
        </div>
        <div class="schedule-info">
          <div class="schedule-title">${sc.title}</div>
          <div class="schedule-time">${sc.time || '시간 미정'}</div>
        </div>
        <div class="schedule-actions">
          <button class="btn btn-danger btn-xs" onclick="deleteSchedule('${sc.id}')">삭제</button>
        </div>
      </div>`;
  }).join('');
}

// ─────────────────────────────────────────
// ATTENDANCE
// ─────────────────────────────────────────

function addSession() {
  const name = document.getElementById('session-name-input').value.trim() || '출석 세션';
  const date = new Date().toISOString().split('T')[0];
  getStudy().sessions.push({ id: uid(), name, date, attended: [] });
  saveDB();
  closeModal('modal-add-session');
  document.getElementById('session-name-input').value = '';
  toast('새 출석 세션이 열렸습니다 📋');
  renderAttendance();
}

function checkAttendance(sessionId) {
  const s    = getStudy(); if (!s) return;
  const sess = s.sessions.find(se => se.id === sessionId);
  if (!sess || sess.attended.includes(db.currentUser.id)) return;
  sess.attended.push(db.currentUser.id);
  saveDB();
  toast('출석 완료! ✅');
  renderAttendance();
}

function renderAttendance() {
  const s             = getStudy(); if (!s) return;
  const el            = document.getElementById('attendance-area');
  const totalSessions = s.sessions.length;
  document.getElementById('total-sessions-count').textContent = totalSessions;

  if (!s.members.length) {
    el.innerHTML = '<div class="empty-state"><div class="icon">👥</div><p>멤버가 없습니다</p></div>';
    return;
  }

  el.innerHTML = s.members.map(memberId => {
    const user  = db.users.find(u => u.id === memberId);
    const nick  = user ? user.nick : memberId;
    const cnt   = s.sessions.filter(se => se.attended.includes(memberId)).length;
    const rate  = totalSessions > 0 ? Math.round((cnt / totalSessions) * 100) : 0;

    // SVG 원형 링 계산
    const r          = 33;
    const circ       = 2 * Math.PI * r;
    const offset     = circ - (rate / 100) * circ;
    const colorClass = rate >= 80 ? '' : rate >= 50 ? 'mid' : 'low';

    // 현재 로그인 유저가 마지막 세션에 미출석인 경우에만 버튼 표시
    const lastSession = s.sessions[s.sessions.length - 1];
    const canAttend   = lastSession
      && !lastSession.attended.includes(memberId)
      && memberId === db.currentUser.id;
    const alreadyDone = !canAttend
      && memberId === db.currentUser.id
      && totalSessions > 0;

    return `
      <div class="member-attendance-card">
        <div class="ring-chart">
          <svg width="80" height="80" viewBox="0 0 80 80">
            <circle class="ring-bg"                   cx="40" cy="40" r="${r}"/>
            <circle class="ring-fill ${colorClass}"   cx="40" cy="40" r="${r}"
              stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/>
          </svg>
          <div class="ring-value">${rate}%</div>
        </div>
        <div class="member-name">${nick}</div>
        <div class="member-count">${cnt}/${totalSessions}회</div>
        ${canAttend   ? `<button class="attend-btn" onclick="checkAttendance('${lastSession.id}')">출석 체크</button>` : ''}
        ${alreadyDone ? `<button class="attend-btn" disabled>출석 완료</button>` : ''}
      </div>`;
  }).join('');
}

// ─────────────────────────────────────────
// MEMBERS
// ─────────────────────────────────────────

function renderMembers() {
  const s  = getStudy(); if (!s) return;
  const el = document.getElementById('members-list');
  document.getElementById('member-count-label').textContent = `${s.members.length}명`;

  el.innerHTML = s.members.map(memberId => {
    const user    = db.users.find(u => u.id === memberId);
    const nick    = user ? user.nick : memberId;
    const isOwner = memberId === s.ownerId;
    const initial = nick.charAt(0);
    return `
      <div class="member-row">
        <div class="member-avatar">${initial}</div>
        <div class="member-info">
          <div class="nick">${nick}</div>
          <div class="role">${memberId}</div>
        </div>
        <span class="badge ${isOwner ? 'badge-mint' : 'badge-navy'}">${isOwner ? '방장' : '멤버'}</span>
      </div>`;
  }).join('');
}

// ─────────────────────────────────────────
// TABS
// ─────────────────────────────────────────

function switchTab(activeTab) {
  const tabs = ['tab-goals', 'tab-schedule', 'tab-attendance', 'tab-members'];
  tabs.forEach(t => {
    const el = document.getElementById(t);
    if (el) el.classList.toggle('hidden', t !== activeTab);
  });
  document.querySelectorAll('.tab-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === tabs.indexOf(activeTab));
  });
}

// ─────────────────────────────────────────
// INIT
// ─────────────────────────────────────────

window.addEventListener('DOMContentLoaded', () => {
  const isJoin = handleJoinLink();
  if (!isJoin) {
    document.getElementById('auth-screen').style.display = 'flex';
  }
});
