/** Accessibility props linking a control to its FormField message. */
export const fieldA11y = (id: string, error?: { message?: string }) => ({
  id,
  'aria-invalid': !!error || undefined,
  'aria-describedby': `${id}-msg`,
})
