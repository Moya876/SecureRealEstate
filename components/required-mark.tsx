export function RequiredMark() {
  return <> <span className="required-mark" aria-hidden="true">*</span><span className="required-mark-description"> (required)</span></>;
}

export function RequiredFieldsNote() {
  return <p className="helper"><span className="required-mark" aria-hidden="true">*</span> Required</p>;
}
