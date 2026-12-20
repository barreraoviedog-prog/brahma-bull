# CHANGELOG — rama feature/bull-ai-coach

## Etapa 1 — auditoría y motor de rutinas validado
- Nuevo ejercicio con animación real: *Fondos de tríceps entre dos sillas o bancos* (namnq, CC0).
- Selección de ejercicios por emparejamiento: ya no deja ranuras vacías si existe una asignación posible.
- El calentamiento cede ejercicios cuando son los únicos compatibles con el objetivo.
- Validador de rutinas (`src/engine/validate.ts`): bloque principal obligatorio y compatible con el objetivo; si no se puede, el día queda `insuficiente` y no se entrega un bloque principal incorrecto.
- Duración real con transiciones (`src/engine/duration.ts`), también en la pantalla del plan.
- Avisos en el plan (qué falta y qué opciones hay).
- Exclusiones, preferencias, limitaciones declaradas e historial como entradas del motor.
- Los programas guardados con el motor anterior se regeneran en el mismo lugar.
