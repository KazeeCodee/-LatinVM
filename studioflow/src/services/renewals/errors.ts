export class RenewalConflictError extends Error {
  constructor(message = "El plan fue actualizado por otra operación. Recargá los datos antes de renovar.") {
    super(message);
    this.name = "RenewalConflictError";
  }
}
