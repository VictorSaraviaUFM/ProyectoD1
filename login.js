document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
  
    const usuario = document.getElementById('usuario').value.trim();
    const password = document.getElementById('password').value.trim();
    const mensaje = document.getElementById('mensaje');
  
    try {
      const response = await fetch('usuarios.json');
      const usuarios = await response.json();
  
      const valido = usuarios.find(u => u.usuario === usuario && u.password === password);
  
      if (valido) {
        mensaje.innerHTML = `✅ Inicio de sesión exitoso.<br>Bienvenid@ <strong>${valido.usuario}</strong> — Rol: <strong>${valido.rol}</strong>`;
        mensaje.style.color = 'green';
  
        localStorage.setItem('usuarioActivo', JSON.stringify(valido));
  
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 1500);
      } else {
        mensaje.textContent = '❌ Usuario o contraseña incorrectos.';
        mensaje.style.color = 'red';
      }
    } catch (error) {
      console.error('Error cargando usuarios.json:', error);
      mensaje.textContent = 'Error al verificar credenciales.';
      mensaje.style.color = 'red';
    }
  });  