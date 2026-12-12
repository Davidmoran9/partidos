# Product

<!-- impeccable:product-schema 1 -->

> Registro inferido del encargo (no hubo ronda de entrevista: el usuario pidió construir de inmediato). Los hechos marcados "inferido" quedan abiertos hasta que el usuario los confirme.

## Platform

web

## Stack

Elegido por el usuario: Express + EJS en formato MVC, para desplegar en Render. Sin login por ahora. Base de datos "más adelante": hoy la persistencia es un archivo JSON detrás de una capa de modelos que se reemplaza por Postgres.

## Users

- Directiva de la Liga (presidente, secretaria, tesorera, comisiones de sanciones, técnica y calificaciones) que administra el campeonato desde un computador. (inferido del HTML original)
- Vocal de turno que llena la hoja de vocalía y recoge firmas en la cancha, probablemente desde un celular. (inferido)

## Product Purpose

Gestionar el campeonato anual de la Liga Deportiva Barrial "El Mirador" (microfútbol, Quito): calendario, resultados, tabla de posiciones, vocalía y actas, jugadores y pases, goleadores, sanciones, tesorería y documentos firmados. Éxito: que la directiva deje de llevar el campeonato en cuadernos y que la tabla salga correcta sola.

## Positioning

Está hecho con el reglamento interno 2026–2027 de la Liga dentro: puntaje 3-1-0, bonificación de etapa, multas por tarjeta (Art. 94), suspensión por 4 amarillas (Art. 75), garantías e inscripciones (Art. 19). Una herramienta genérica de ligas no trae esas reglas.

## Operating Context

Cancha del Barrio El Mirador Alto, sector La Argelia, Quito. Asamblea los miércoles 19:00. Tres categorías con equipos propios: Máxima (12), Primera (15) y Femenino (11). Partidos de 80 minutos, 9 jugadores en cancha. Moneda USD.

## Capabilities and Constraints

- Funciones heredadas del HTML original: posiciones, partidos, vocalía con firmas trazadas, equipos, jugadores, goleadores, sanciones, tesorería, documentos certificados, reglamento.
- Quitado a propósito en esta versión: cambio de usuario y PIN (eran decorativos, cualquiera podía cambiar de rol); un solo campeonato activo.
- Los calendarios del HTML original tenían cruces repetidos y faltantes; esta versión los genera con el método del círculo.
- Abierto: base de datos, login, qué datos de ejemplo se quedan en producción.

## Brand Commitments

Nombre "Gestor Pro - Liga Deportiva Barrial El Mirador", Acuerdo Ministerial No. 3865, fundada el 15 de septiembre de 1992. Paleta verde esmeralda y ámbar, heredada del HTML original (pedida por el usuario).

## Evidence on Hand

El reglamento y los 38 clubes salen del HTML original (`src/db/reglamento.txt`, `src/db/equipos.json`). Los 4 jugadores, la sanción y las 4 transacciones de ejemplo se conservan tal cual por pedido del usuario. No hay logo oficial de la Liga ni fotos.

## Product Principles

1. El reglamento manda: las reglas se calculan, no se recuerdan.
2. Rápido en la cancha: la vocalía se llena con el pulgar, de pie, a pleno sol.
3. Cada dato tiene una sola fuente; las estadísticas se derivan de las actas, no se teclean dos veces.
4. Lo que se firma queda verificable.

## Accessibility & Inclusion

Español de Ecuador. Contraste AA mínimo, objetivos táctiles de 44 px en la vocalía, navegación por teclado.
