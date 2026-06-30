# Notas de presentacion

## Mensaje corto

Esta demo muestra como Provincia NET podria pasar de planillas dispersas a una vista web simple para detectar, priorizar y corregir inconsistencias entre Tu Recibo, Visma y controles manuales de RRHH.

## Flujo

1. RRHH carga los Excel o ZIPs.
2. La app identifica fuentes y headers.
3. Se normalizan campos clave como Legajo, CUIL, estados, fechas y textos.
4. Se aplican reglas por dominio.
5. Cada incumplimiento se transforma en una fila accionable.
6. Gerencia mira el dashboard; RRHH trabaja desde el detalle.

## Decisiones importantes

- No se cruzan personas por nombre como regla automatica.
- Domicilios parecidos se mandan a revision manual.
- Las reglas y severidades finales deben confirmarse con Provincia NET.
- La demo publicada usa solo data sintetica.
