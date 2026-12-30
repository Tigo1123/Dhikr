# ذِكر

تطبيق أذكار (PWA) بلا إطار عمل ولا خطوة بناء. ملفات التطبيق في `dist/`.

- تشغيل محلي: `npm start` ثم افتح http://localhost:8000
- الاختبارات: `npm test`
- بعد استنساخ المستودع مرة واحدة: `git config core.hooksPath .githooks` ليتغيّر إصدار التخزين المؤقت تلقائيًا عند كل commit يعدّل `dist/`
- مصادر الأذكار والمراجع وما لم يُتحقق منه: [docs/data-review.md](docs/data-review.md)
- خطة التصميم: [docs/design-plan.md](docs/design-plan.md)
- الخطوط في `dist/fonts/` برخصة SIL Open Font License 1.1، ونص الرخصة بجانبها
- مواقيت الصلاة والقبلة: مكتبة [adhan](https://github.com/batoulapps/adhan-js) 4.4.6 (MIT)، نسخة محلية في `dist/vendor/`
- المدن: [GeoNames](https://www.geonames.org) (CC BY 4.0، بتعديل)، يبنيها `scripts/build-cities.py`
- تصحيح البوصلة في `dist/declination.js`: نموذج NOAA WMM2025 (ملكية عامة)، صالح حتى نهاية 2029 ثم يحتاج إلى تحديث
- مقارنة المواقيت بجداول منشورة: [docs/prayer-times-check.md](docs/prayer-times-check.md)
