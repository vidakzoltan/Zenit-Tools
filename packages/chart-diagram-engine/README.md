# Chart and diagram engine / Diagrammegjelenítő motor

**Status: candidate — reserved source directory, documentation only.**

Standard reference: STD-032. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md) and [development issue #6](https://github.com/vidakzoltan/Zenit-Tools/issues/6).

Purpose: reusable chart configuration and rendering lifecycle, common statistical chart types and technical XY diagrams, explicit units and axis scales, optional renderer adapters, theme, accessibility, interactions, state handling and export capabilities. Domain calculations, data access, application-specific report logic and document composition remain outside this package. Chart.js is an adapter candidate, not an approved dependency; custom Canvas/SVG adapters may be evaluated. No mandatory external service or CDN.

Magyarul: közös statisztikai, pénzügyi és műszaki diagrammegjelenítés, életciklus, tengelyek, egységek, témák, hozzáférhetőség, interakció és képességfüggő export. Üzleti számítás, adatforrás és alkalmazásspecifikus riportlogika a fogyasztónál marad. A renderelőadapterek és függőségek az audit és ADR során véglegesítendők.

No runtime code, installable package, API, version or released artifact exists here yet. Implementation boundaries and necessary dependencies will be validated by consumer source audits. No application-specific business logic or mandatory project service dependency is allowed.
