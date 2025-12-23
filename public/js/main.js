/**
 * @file main.js
 * @description Lógica principal del frontend para la aplicación Firekit.
 * Implementa el flujo de autenticación con Google usando ID Tokens y se comunica con el worker.
 */

const WORKER_BASE_URL = 'https://firebase.synch.workers.dev';

/**
 * Decodifica un JWT (JSON Web Token).
 * Función proporcionada por el usuario.
 */
function decodeJWT(token) {
  let base64Url = token.split(".")[1];
  let base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  let jsonPayload = decodeURIComponent(
    atob(base64)
      .split("")
      .map(function (c) {
        return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
      })
      .join("")
  );
  return JSON.parse(jsonPayload);
}

/**
 * Maneja la respuesta de credenciales de Google (ID Token).
 * Función proporcionada por el usuario, adaptada para enviar el token al worker.
 */
async function handleCredentialResponse(response) {
  console.log("Encoded JWT ID token: " + response.credential);

  const sessionStatusElement = document.getElementById('session-status');
  const loginButtonContainer = document.querySelector('.g_id_signin');
  const logoutButton = document.getElementById('logout-btn');

  sessionStatusElement.textContent = 'Verificando token...';

  try {
    const responsePayload = decodeJWT(response.credential);

    console.log("Decoded JWT ID token fields:");
    console.log("  Full Name: " + responsePayload.name);
    console.log("  Email: " + responsePayload.email);

    // Enviar el ID Token al worker para verificación y creación de sesión
    const workerResponse = await fetch(`${WORKER_BASE_URL}/auth/google/verify-id-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: response.credential }),
    });

    if (!workerResponse.ok) {
      const errorData = await workerResponse.json();
      throw new Error(errorData.details || 'El worker no pudo verificar el ID Token.');
    }

    const sessionData = await workerResponse.json();
    
    console.log('Sesión iniciada exitosamente desde el worker.');
    window.sessionData = sessionData; // Guardar datos de sesión del worker
    localStorage.setItem('sessionData', JSON.stringify(sessionData)); // Persistir sesión

    sessionStatusElement.textContent = `Sesión iniciada como: ${responsePayload.email}\nID Token verificado.`;

    // Mostrar botón de logout y ocultar botón de login
    if (loginButtonContainer) loginButtonContainer.style.display = 'none';
    if (logoutButton) logoutButton.style.display = 'block';

  } catch (error) {
    console.error('Error en el flujo de autenticación:', error);
    sessionStatusElement.textContent = `Error al iniciar sesión: ${error.message}`;
    if (loginButtonContainer) loginButtonContainer.style.display = 'block';
    if (logoutButton) logoutButton.style.display = 'none';
  }
}

/**
 * Cierra la sesión del usuario.
 */
function logout() {
  console.log('Cerrando sesión...');
  window.sessionData = null; // Limpiar datos de sesión
  localStorage.removeItem('sessionData'); // Eliminar de persistencia
  document.getElementById('session-status').textContent = 'No has iniciado sesión.';

  // Mostrar botón de login y ocultar botón de logout
  const loginButtonContainer = document.querySelector('.g_id_signin');
  const logoutButton = document.getElementById('logout-btn');
  if (loginButtonContainer) loginButtonContainer.style.display = 'block';
  if (logoutButton) logoutButton.style.display = 'none';
}

document.addEventListener('DOMContentLoaded', () => {
  console.log('Firekit Frontend Inicializado.');
  // Cargar sesión desde localStorage
  const storedSessionData = localStorage.getItem('sessionData');
  if (storedSessionData) {
      window.sessionData = JSON.parse(storedSessionData);
  }

  // Asignar evento al botón de logout
  const logoutButton = document.getElementById('logout-btn');
  if (logoutButton) {
    logoutButton.addEventListener('click', logout);
  }

  // Gestionar visibilidad inicial de botones y estado de sesión
  const loginButtonContainer = document.querySelector('.g_id_signin');
  const sessionStatusElement = document.getElementById('session-status');

  if (window.sessionData && window.sessionData.user) {
    if (loginButtonContainer) loginButtonContainer.style.display = 'none';
    if (logoutButton) logoutButton.style.display = 'block';
    sessionStatusElement.textContent = `Sesión iniciada como: ${window.sessionData.user.email}\nID Token verificado.`;
  } else {
    if (loginButtonContainer) loginButtonContainer.style.display = 'block';
    if (logoutButton) logoutButton.style.display = 'none';
    sessionStatusElement.textContent = 'No has iniciado sesión.';
  }

  getAndDisplayAllowedOrigins();
});

/**
 * Función original para obtener los orígenes permitidos del worker.
 */
async function getAndDisplayAllowedOrigins() {
    const outputElement = document.getElementById('output');
    outputElement.textContent = 'Cargando orígenes permitidos...';
    console.log('Fetching allowed origins from worker...');

    try {
        const response = await fetch(`${WORKER_BASE_URL}/get-allowed-origins`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Error fetching allowed origins - Status:', response.status, 'Text:', errorText);
            throw new Error(`Error del servidor: ${response.status} ${errorText}`);
        }

        const data = await response.json();
        outputElement.textContent = JSON.stringify(data, null, 2);
        console.log('Allowed origins fetched successfully:', data);

    } catch (error) {
        console.error('Error al obtener los orígenes permitidos (CORS o Worker Issue):', error);
        outputElement.textContent = `Error: ${error.message}`;
    }
}

