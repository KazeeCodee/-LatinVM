export const abilities = {
  agenda: ["Ver agenda", "Calendario de reservas y filtros del estudio."],
  create: ["Crear reservas", "Elegir un miembro, espacio y horario."],
  reschedule: ["Reprogramar", "Modificar horarios y recalcular cupos."],
  cancel: ["Cancelar reservas", "Anular turnos y aplicar la política de devolución."],
  dashboard: ["Ver resumen", "Indicadores de actividad, cupos y vencimientos."],
  members: ["Gestionar miembros", "Altas, datos, estado, asignación de planes y ajustes de cupos."],
  spaces: ["Gestionar espacios", "Salas, imágenes, disponibilidad y bloqueos."],
  plans: ["Gestionar planes", "Precios, vigencias, cupos y condiciones."],
  renewals: ["Pagos y renovaciones", "Consultar el historial, registrar pagos y renovar planes."],
} as const;

export type Ability = keyof typeof abilities;
export const abilityKeys = Object.keys(abilities) as Ability[];
export const presets = {
  read: { label: "Solo reservas", permissions: [] },
  reception: { label: "Recepción", permissions: ["agenda", "create", "reschedule"] },
  operation: { label: "Operación", permissions: ["agenda", "create", "reschedule", "cancel", "dashboard", "members"] },
  full: { label: "Acceso total", permissions: abilityKeys },
} satisfies Record<string, { label: string; permissions: Ability[] }>;
