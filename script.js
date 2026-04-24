
document.querySelectorAll('.login-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    window.location.href = 'login.html';
  });
});

document.querySelectorAll('.demo-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    window.location.href = 'dashboard.html';
  });
});