/* ═══════════════════════════════════════════════════════
   auth_check.js
   Paste in index.html BEFORE api.js and app.js like this:

   <script src="auth_check.js"></script>
   <script src="api.js"></script>
   <script src="app.js"></script>

   This file:
   1. Checks if user is logged in
   2. If not → redirects to login.html
   3. Adds logout button to profile page
   4. Shows patient name from token
═══════════════════════════════════════════════════════ */

(function () {
  const token = localStorage.getItem('nurseai_token');

  // ── If no token → go to login page ─────────────────
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  // ── Decode token to get user info ───────────────────
  function parseJWT(token) {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(window.atob(base64));
    } catch (e) {
      return null;
    }
  }

  const payload = parseJWT(token);

  // ── Check if token is expired ───────────────────────
  if (payload && payload.exp) {
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      localStorage.removeItem('nurseai_token');
      window.location.href = 'login.html';
      return;
    }
  }

  // ── Add logout function globally ────────────────────
  window.logoutUser = function () {
    if (confirm('Are you sure you want to sign out?')) {
      localStorage.removeItem('nurseai_token');
      window.location.href = 'login.html';
    }
  };

  // ── Add logout button after page loads ─────────────
  window.addEventListener('load', () => {
    setTimeout(() => {
      const profileBody = document.querySelector('#pg-profile .page-body');
      if (profileBody && !document.getElementById('logoutBtn')) {
        const btn = document.createElement('button');
        btn.id = 'logoutBtn';
        btn.innerHTML = '🚪 Sign Out';
        btn.style.cssText = `
          width: 100%;
          padding: 13px;
          margin-top: 12px;
          border-radius: 12px;
          border: 1.5px solid #E8556D;
          background: #FDE8EC;
          color: #8B2035;
          font-size: 15px;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          transition: background 0.15s;
        `;
        btn.onmouseenter = () => btn.style.background = '#F5C4CC';
        btn.onmouseleave = () => btn.style.background = '#FDE8EC';
        btn.onclick = window.logoutUser;
        profileBody.appendChild(btn);
      }
    }, 3000);
  });

})();