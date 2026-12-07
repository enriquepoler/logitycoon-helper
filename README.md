# LogiTycoon Helper

Userscript de Tampermonkey para [LogiTycoon](https://www.logitycoon.com/eu1/) (servidor EU1). Acelera las tareas repetitivas con atajos de teclado (una tecla = una acción del juego, nada automático), calcula la rentabilidad real de los viajes y avisa de lo que se suele olvidar.

## Instalar

1. Instala la extensión [Tampermonkey](https://www.tampermonkey.net/) en tu navegador.
2. Abre este enlace y pulsa **Instalar**:
   **[logitycoon-helper.user.js](https://raw.githubusercontent.com/enriquepoler/logitycoon-helper/main/logitycoon-helper.user.js)**
3. Entra en el juego: abajo a la derecha aparece el panel del script con su versión.

Tampermonkey comprueba cada día si hay versión nueva y la instala sola. Para forzarlo: Tampermonkey → Panel de control → «Buscar actualizaciones».

## Primeros pasos

- **⚙ Ajustes** (en el panel): tu cabina y remolque, licencia objetivo, combustible, países a vigilar… Cada navegador guarda sus propios ajustes.
- **?** (o «? Atajos» en el panel): chuleta con las teclas de la página en la que estás.
- **H**: plegar o desplegar el panel. Se puede arrastrar desde la cabecera (doble clic: vuelve a la esquina).

## Qué hace

| Página | Ayuda |
| --- | --- |
| Viajes | Neto y €/min de cada viaje, mejores marcados, selección que se mantiene, ↑↓ + Espacio para aceptar, balance de camiones por ciudad y aviso si te pasas |
| Almacén | Cargas por estado, neto previsto del ciclo, cronómetro de vuelta, cargas saltadas y por qué |
| Carga | 1/2/3 asignar, D acción principal, Espacio siguiente paso, N siguiente carga del mismo bloque, avisos de combustible y neumáticos |
| Estación de servicio | Repostar con una tecla, camión a camión |
| Garaje y fichas | Montar accesorios y vender en serie, neumáticos por camión, aviso de renovación |
| Concesionarios | Comprar el mismo modelo con Espacio |
| Tienda general | Neumáticos de temporada: Espacio compra juegos hasta tener uno por camión (el Garaje los cambia todos de una vez) |
| Empleados | Enfermos y parados por colores, traslados con Espacio, licencias en serie, jubilaciones y reemplazos; contratar en serie con Espacio |
| Contratos y servicios | Mejor oferta por unidad y hora, selección que se mantiene, avisos de caducidad (técnicos) |
| Todas | Cuenta atrás de llegada en el título de la pestaña y aviso (notificación y sonido) cuando llegan los camiones |
| Inicio / Finanzas | Resumen del día (técnico, luz y agua, jubilaciones, licencias, neumáticos, refinerías y estaciones), cuántos camiones puedes comprar, patrimonio, gastos fijos y beneficio real |
| Estación de servicio | Combustible de la corporación en los países vigilados |
| Edificios de la corporación | Refinerías: Espacio para rellenarlas de crudo una tras otra (con precio máximo opcional) y para transportar su combustible en serie a la estación de su país; estaciones: hueco libre contando lo que va en camino |

El script lee páginas del juego en segundo plano solo cuando hace falta, en fila y despacio, para no provocar la pantalla de espera del juego.
