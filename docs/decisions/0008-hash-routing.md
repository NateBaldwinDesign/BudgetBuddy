# 0008. Hash routing with wouter

- Status: accepted
- Date: 2026-12-03

## Decision

Use hash-based routes (#/paycheck) via wouter.

## Why

GitHub Pages can't rewrite unknown paths to index.html; hash routes always work. wouter is tiny.

## Options rejected

- React Router: larger.
- 404.html redirect trick: fragile.
