import { Icon } from './Icons'

const demoStatuses = [
  { title: 'Awaiting Review', detail: 'A review has not started yet.', icon: 'clock' as const, tone: 'amber' },
  { title: 'Under Review', detail: 'An illustrative in-progress state.', icon: 'activity' as const, tone: 'blue' },
  { title: 'Approved', detail: 'A sample completed state.', icon: 'checkCircle' as const, tone: 'green' },
  { title: 'Rejected', detail: 'A sample action-needed state.', icon: 'info' as const, tone: 'rose' },
]

export function StatusShowcase() {
  return (
    <section aria-labelledby="status-title" className="status-section">
      <div className="section-heading status-heading">
        <div>
          <span className="eyebrow">STATUS EXAMPLES</span>
          <h2 id="status-title">Clear at every step.</h2>
        </div>
        <span className="demo-tag">Illustrative only</span>
      </div>
      <div className="status-grid">
        {demoStatuses.map((status) => (
          <article className="status-card" key={status.title}>
            <span className={`status-icon tone-${status.tone}`}><Icon name={status.icon} size={19} /></span>
            <div>
              <h3>{status.title}</h3>
              <p>{status.detail}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="status-disclaimer">
        These examples do not represent a real submission or any departmental decision.
      </p>
    </section>
  )
}
