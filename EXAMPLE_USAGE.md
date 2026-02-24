# Excel Export Edge Function - Примерна употреба

## Edge Function: `export-request`

Тази функция генерира Excel (.xlsx) файл с **реална Excel таблица** (`tblMaterials`), съвместима с Power Automate.

---

## 📋 Какво генерира функцията?

### 1️⃣ Sheet "Заявка"
Съдържа метаданни за заявката:
- Име на фирма/направление
- Име и Фамилия на Заявителя
- Наименование на обект / № Възлагане
- Желана дата на доставка
- Адрес за доставка
- Допълнителни забележки

### 2️⃣ Sheet "Материали"
Съдържа **реална Excel Table** с име `tblMaterials`:

| Колона | Тип | Описание |
|--------|-----|----------|
| **Код BORA** | текст | Код на материала |
| **Име** | текст | Наименование |
| **Мерна единица** | текст | м, бр, кг и т.н. |
| **Количество** | число | Форматирано с 2 десетични знака |
| **Забележка** | текст | Допълнителна информация |

---

## 🚀 Как да използвам функцията?

### Frontend пример (TypeScript/React):

```typescript
import { supabase } from './lib/supabase';

async function exportRequest() {
  const materials = [
    {
      codeBora: "49402512",
      name: "PE 100-RC",
      unit: "м",
      qty: 600,
      note: "Спешна доставка"
    },
    {
      codeBora: "49402513",
      name: "PE 80 SDR 11",
      unit: "м",
      qty: 450,
      note: ""
    },
    {
      codeBora: "49402514",
      name: "Фитинг колено 90°",
      unit: "бр",
      qty: 25,
      note: "Диаметър 110mm"
    },
  ];

  const meta = {
    companyName: "РАЙ КОМЕРС ЕООД",
    applicantFullName: "Иван Петров",
    projectNameOrNumber: "Проект Логистика 2026",
    desiredDate: "2026-03-15",
    deliveryAddress: "София, ул.Example 123",
    additionalNotes: "Доставката да се извърши на склад А"
  };

  try {
    const { data, error } = await supabase.functions.invoke('export-request', {
      body: { materials, meta }
    });

    if (error) {
      console.error('Грешка:', error);
      return;
    }

    // Изтегляне на файла
    const base64Data = data.excelFile;
    const fileName = data.fileName;

    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    console.log('Файлът е изтеглен успешно!');
  } catch (err) {
    console.error('Неочаквана грешка:', err);
  }
}

// Извикване
exportRequest();
```

---

## 📤 Request Body формат

```json
{
  "materials": [
    {
      "codeBora": "49402512",
      "name": "PE 100-RC",
      "unit": "м",
      "qty": 600,
      "note": "Спешна доставка"
    },
    {
      "codeBora": "49402513",
      "name": "PE 80 SDR 11",
      "unit": "м",
      "qty": 450,
      "note": ""
    }
  ],
  "meta": {
    "companyName": "РАЙ КОМЕРС ЕООД",
    "applicantFullName": "Иван Петров",
    "projectNameOrNumber": "Проект Логистика 2026",
    "desiredDate": "2026-03-15",
    "deliveryAddress": "София, ул. Example 123",
    "additionalNotes": "Доставката да се извърши на склад А"
  }
}
```

---

## ✅ Response формат

### Успех (200):
```json
{
  "success": true,
  "excelFile": "UEsDBBQABgAIAAAAIQD...",
  "fileName": "Zaiavka_Logistika_Ivan_Petrov_2026-02-24.xlsx"
}
```

### Грешка (401):
```json
{
  "error": "Грешка при автентикация"
}
```

### Грешка (500):
```json
{
  "error": "Грешка при генериране на Excel файл",
  "details": "..."
}
```

---

## 🔐 Автентикация

Функцията изисква валиден JWT token (автоматично подаван от `supabase.functions.invoke()`).

---

## 📊 Power Automate интеграция

Excel таблицата `tblMaterials` е съвместима с Power Automate действието:
**"List rows present in a table"**

1. Качи файла в OneDrive/SharePoint
2. Използвай действието "List rows present in a table"
3. Избери файла и таблица: **tblMaterials**
4. Всеки ред ще бъде достъпен като обект с полета:
   - `Код BORA`
   - `Име`
   - `Мерна единица`
   - `Количество`
   - `Забележка`

---

## 📦 Формат на файла

```
Zaiavka_Logistika_<Applicant_Name>_<YYYY-MM-DD>.xlsx
```

Пример:
```
Zaiavka_Logistika_Ivan_Petrov_2026-02-24.xlsx
```

---

## 🎨 Форматиране

- **Header ред**: Bold, син фон (#4472C4), бял текст
- **Количество**: Число с 2 десетични знака (0.00)
- **Колони**: Автоматична ширина за четимост
- **Филтри**: Активирани за всички колони

---

## 🧪 Тестови данни

```typescript
const testMaterials = [
  { codeBora: "49402512", name: "PE 100-RC", unit: "м", qty: 600, note: "Спешна доставка" },
  { codeBora: "49402513", name: "PE 80 SDR 11", unit: "м", qty: 450, note: "" },
  { codeBora: "49402514", name: "Фитинг колено 90°", unit: "бр", qty: 25, note: "Диаметър 110mm" },
  { codeBora: "49402515", name: "Заварка електрична", unit: "бр", qty: 12, note: "За PE 100" },
  { codeBora: "49402516", name: "Тръба HDPE DN110", unit: "м", qty: 850, note: "Синя маркировка" },
];

const testMeta = {
  companyName: "РАЙ КОМЕРС ЕООД",
  applicantFullName: "Иван Петров",
  projectNameOrNumber: "Проект Логистика 2026",
  desiredDate: "2026-03-15",
  deliveryAddress: "София, ул. Example 123",
  additionalNotes: "Доставката да се извърши на склад А между 8:00-16:00"
};
```

---

## ✨ Ключови предимства

✅ **Реална Excel таблица** (не просто клетки)
✅ **Power Automate съвместима**
✅ **Автоматични филтри**
✅ **Форматиране на числа**
✅ **Кирилица в header-и**
✅ **Автоматично име на файл**
✅ **Сигурност чрез JWT**

---

## 🔧 Технически детайли

- **Библиотека**: `exceljs@4.4.0`
- **Table name**: `tblMaterials`
- **Table ref**: `A1`
- **Sheets**: "Заявка", "Материали"
- **CORS**: Пълна поддръжка
