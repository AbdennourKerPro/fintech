---
name: Finance
description: Interface d’investissement personnelle en graphite, verre fumé et argent.
colors:
  canvas: "#0e0f11"
  panel: "#1c1e22"
  subtle: "#27292d"
  field: "#141518"
  ink: "#f4f4f6"
  body: "#c9cbd0"
  muted: "#a2a4ad"
  line: "#383a40"
  outline: "#73757d"
  accent: "#e8e9ed"
  accent-ink: "#17191c"
  accent-secondary: "#898c96"
  accent-surface: "#33363d"
rounded:
  control: "11px"
  panel: "16px"
  dock: "26px"
typography:
  body:
    fontFamily: "Mona Sans Variable, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.625
---

# Finance

## Overview

Finance emploie des surfaces graphite et des reflets argentés. Le cadran de l’accueil présente les douze derniers mois de versements et donne sa forme à l’illustration de connexion.

## Colors

L’argent distingue les actions principales et l’onglet actif. Les formulaires s’appuient sur un fond plus sombre que celui des cartes et sur un contour lisible lorsque le champ est vide. Le cadran distingue les versements par la taille, le remplissage et le contour de ses repères.

## Typography

Mona Sans Variable sert aux titres, aux commandes et aux libellés. Les montants utilisent des chiffres tabulaires.

## Layout

Sur ordinateur, la navigation reste accessible dans une colonne latérale. Sur mobile, elle flotte au bas de l’écran. Quand Finance est lancé depuis l’écran d’accueil, le défilement s’effectue entre l’en-tête et le dock, qui dispose de sa propre rangée au-dessus de la marge système. L’accueil présente le portefeuille puis les actions du mois.

## Elevation & Depth

Les panneaux sont délimités par un contour et un reflet discret. Le dock mobile utilise le flou dans le navigateur et une finition graphite opaque dans la version installée.

## Components

Les actions principales ont une finition argentée. Les actions secondaires restent graphite. Les commandes gardent un contour de focus visible et leurs états pressé et désactivé se distinguent par la teinte.
