import AuraIcon from './AuraIcon.jsx'

export default function AuraIconButton({ icon, size = 20, label, accent, variant, children, className = '', type = 'button', ...props }) {
  return (
    <button {...props} type={type} aria-label={label} className={`aura-icon-button ${className}`} data-icon-button-variant={variant}>
      <AuraIcon name={icon} size={size} accent={accent} />
      {children}
    </button>
  )
}
