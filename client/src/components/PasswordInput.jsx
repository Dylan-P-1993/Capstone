import { useId, useState } from 'react';

/**
 * A labeled password box with a Show/Hide button, so people can check what they typed.
 * The button sits outside the <label>, so screen readers announce the box as just its label.
 * Other props go on the <input>.
 */
export default function PasswordInput({ label, hint, ...inputProps }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div className="password-label">
      <label htmlFor={id}>{label}</label>
      <span className="password-field">
        <input
          {...inputProps}
          id={id}
          type={shown ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          type="button"
          className="link-button"
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </span>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
