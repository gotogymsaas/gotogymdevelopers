import React from 'react';
import logoUrl from '../../assets/gotogym-logo.jpg';

export const DashboardWelcomeSection: React.FC = () => {
  return (
    <section className="gtg-dashboard-home">
      <div className="gtg-dashboard-home-hero">
        <div className="gtg-dashboard-home-copy">
          <span className="gtg-dashboard-home-kicker">GoToGym Developers</span>
          <h1>Tu bienestar, un paso a la vez.</h1>
          <p>
            Hay muchas formas de cuidar tu bienestar. Aquí puedes consultar tus registros y herramientas para elegir qué quieres explorar hoy.
          </p>
        </div>

        <aside className="gtg-dashboard-home-signal" aria-label="Señal GoToGym">
          <img src={logoUrl} alt="" aria-hidden="true" />
          <div className="gtg-dashboard-home-signal-line" />
          <div className="gtg-dashboard-home-signal-copy">
            <strong>Pequeños pasos, a tu ritmo.</strong>
            <span>Consulta tus herramientas y encuentra la información que necesitas.</span>
          </div>
        </aside>
      </div>

      <div className="gtg-dashboard-home-grid">
        <article className="gtg-dashboard-home-panel gtg-dashboard-home-focus">
          <span className="gtg-dashboard-home-label">Vista general</span>
          <h2>Tu espacio GoToGym</h2>
          <p>
            Explora las herramientas disponibles y encuentra información que te ayuda a comprender tus hábitos.
          </p>
        </article>

        <article className="gtg-dashboard-home-panel gtg-dashboard-home-mission">
          <span className="gtg-dashboard-home-label">Prioridad</span>
          <h2>Información útil, lectura clara</h2>
          <p>
            Consulta tus conexiones, tus dispositivos y tus registros de GoToGym, según la información disponible.
          </p>
        </article>
      </div>
    </section>
  );
};
