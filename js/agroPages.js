const TOPIC_CONTENT = {
  agronomy: {
    specialty: '35.02.05 Агрономия · ГАОУСПО «ОАК»',
    hours: '144 уч. часа · Полевая практика',
    leadTitle: 'Почвы и севообороты',
    leadText:
      'Рациональное использование чернозёмных почв строится на чередовании культур с разной глубиной корневой системы. Это сохраняет структуру пахотного слоя, удерживает влагу и снижает потребность в пестицидах на 25–30%.',
    scheme1Title: 'Схема 1. Профиль типичного чернозёма',
    scheme1Type: 'soil_profile',
    scheme2Title: 'Схема 2. 4-польный зернопаропропашной севооборот',
    scheme2Type: 'crop_rotation',
    scheme2Note:
      'Переход культур по годам разрывает циклы сорняков и накопления фитопатогенов. Озимая пшеница по чистому пару формирует на 18–24% более высокий урожай зерна 3-го класса.',
    normsTitle: 'Нормативы плодородия и питания',
    normsCols: ['Показатель', 'Норма / Диапазон', 'Метод оценки'],
    normsRows: [
      ['Содержание гумуса (Aпах)', '5,8 – 7,4 %', 'По Тюрину'],
      ['Кислотность почвы (pHсол)', '6,2 – 6,9 (нейтр.)', 'Потенциометрия'],
      ['Азот нитратный (перед посевом)', '14 – 22 мг/кг', 'Ионометрия'],
      ['Глубина вспашки под зябь', '25 – 28 см', 'Бороздомер'],
    ],
    methodText:
      'Перед весенним севом проводится отбор почвенных проб по сетке 1 проба на 5 га. На основании картограмм рассчитывается дифференцированное внесение аммиачной селитры и аммофоса.',
    scheme3Title: 'Схема 3. Потребление NPK по фазам развития (%)',
    scheme3Type: 'npk_bars',
    practiceTitle: 'Практикум на опытном поле ОАК',
    practiceItems: [
      '1. Заложить почвенный разрез глубиной 1,2 м и описать горизонты Aпах, A1, B и C.',
      '2. Определить гранулометрический состав почвы методом раскатывания шнура.',
      '3. Составить ротационную таблицу 4-польного севооборота с расчётом баланса гумуса.',
      '4. Проверить норму высева семян пшеницы (4,5 млн всхожих зёрен/га) с настройкой сошников.',
    ],
  },
  agrotech: {
    specialty: '35.02.16 Эксплуатация и ремонт с/х техники',
    hours: '168 уч. часов · Учебный мехдвор ОАК',
    leadTitle: 'Устройство комбайна и навески',
    leadText:
      'Современный зерноуборочный агрегат объединяет механический обмолот, пневматическую очистку и телеметрию потерь. Точная настройка зазора подбарабанья уменьшает дробление зерна ниже 1,2%.',
    scheme1Title: 'Схема 1. Технологический тракт комбайна',
    scheme1Type: 'harvester_flow',
    scheme2Title: 'Схема 2. Контур гидросистемы трактора МТЗ',
    scheme2Type: 'hydraulics',
    scheme2Note:
      'Шестерённый насос НШ-32 создаёт рабочее давление до 20 МПа. Золотниковый распределитель направляет поток в силовой цилиндр трёхточечной навески для плавного заглубления плуга.',
    normsTitle: 'Контрольные регулировки агрегатов',
    normsCols: ['Узел / Параметр', 'Номинал', 'Контроль'],
    normsRows: [
      ['Давление в гидросистеме МТЗ', '16 – 20 МПа', 'Манометр КИ-4815'],
      ['Зазор подбарабанья (пшеница)', '14 / 6 мм', 'Калибр-щуп'],
      ['Частота вращения барабана', '820 – 950 об/мин', 'Тахометр'],
      ['Точность автопилота RTK-GPS', '± 2,5 см', 'Базовая станция'],
    ],
    methodText:
      'Ежесменное ТО (ЕТО) выполняется до выезда в загонку: проверяется натяжение ремней привода мотовила, уровень масла в гидробаке и чистота радиатора.',
    scheme3Title: 'Схема 3. Движение по RTK-GPS (перекрытие 0%)',
    scheme3Type: 'rtk_gps',
    practiceTitle: 'Задания лабораторной на полигоне',
    practiceItems: [
      '1. Выполнить агрегатирование трактора МТЗ-82 с плугом ПЛН-3-35 на ровной площадке.',
      '2. Отрегулировать горизонтальность рамы верхней и правой раскосной тягами.',
      '3. Настроить ширину захвата в терминале RTK-навигатора (6,0 м) и пройти контрольную полосу.',
      '4. Проверить потери зерна за соломотрясом при скорости движения 6,5 км/ч.',
    ],
  },
  botany: {
    specialty: '35.02.05 Агрономия · Лаборатория семеноводства',
    hours: '96 уч. часов · Лабораторный атлас',
    leadTitle: 'Строение зерна и фотосинтез',
    leadText:
      'Качество посевного материала определяет стартовую энергию роста. Крупный зародыш и плотный крахмалистый эндосперм обеспечивают дружные всходы на 4–5 суток раньше при весеннем дефиците влаги.',
    scheme1Title: 'Схема 1. Продольный разрез зерновки пшеницы',
    scheme1Type: 'seed_anatomy',
    scheme2Title: 'Схема 2. Фотосинтез и транспорт веществ',
    scheme2Type: 'photosynthesis',
    scheme2Note:
      'Хлоропласты листа преобразуют CO₂ и воду в глюкозу под действием квантов света (450 и 660 нм). По флоэме сахара поступают в колос, а по ксилеме поднимаются вода и минеральные ионы.',
    normsTitle: 'Посевные качества семян (ГОСТ)',
    normsCols: ['Класс семян', 'Всхожесть, %', 'Чистота, %'],
    normsRows: [
      ['Оригинальные (ОС)', 'не менее 95 %', '99,2 %'],
      ['Элитные (ЭС)', 'не менее 93 %', '99,0 %'],
      ['Репродукционные (РС)', 'не менее 92 %', '98,0 %'],
      ['Масса 1000 зёрен озимых', '38 – 46 г', 'Весовой метод'],
    ],
    methodText:
      'Проращивание на всхожесть проводят при +20 °C на увлажнённой фильтровальной бумаге. Энергию прорастания учитывают на 3-и сутки, итоговую всхожесть — на 7-е сутки.',
    scheme3Title: 'Схема 3. Фазы роста злаков по шкале BBCH',
    scheme3Type: 'bbch_scale',
    practiceTitle: 'Микроскопия в лаборатории ОАК',
    practiceItems: [
      '1. Выполнить продольный срез набухшей зерновки и рассмотреть щиток под бинокуляром.',
      '2. Провести йодную пробу эндосперма и зафиксировать окраску крахмальных зёрен.',
      '3. Определить фазу органогенеза конуса нарастания яровой пшеницы в период кущения.',
      '4. Рассчитать хозяйственную годность партии семян при чистоте 98,5% и всхожести 94%.',
    ],
  },
  veterinary: {
    specialty: '36.02.01 Ветеринария и Зоотехния · ОАК',
    hours: '160 уч. часов · Учебная ветклиника',
    leadTitle: 'Физиология жвачных и осмотр',
    leadText:
      'Многокамерный желудок крупного рогатого скота (рубец, сетка, книжка, сычуг) ферментирует грубую клетчатку благодаря симбиотической микрофлоре. Нарушение pH рубца ведёт к снижению молочной продуктивности.',
    scheme1Title: 'Схема 1. Отделы желудка КРС',
    scheme1Type: 'cow_stomach',
    scheme2Title: 'Схема 2. Топография инъекций и термометрии',
    scheme2Type: 'vet_points',
    scheme2Note:
      'Внутримышечные инъекции выполняют в верхнюю треть шеи или ягодичную группу мышц; внутривенные — в ярёмную вену верхней трети шеи после фиксации животного.',
    normsTitle: 'Клинические и зоотехнические нормы',
    normsCols: ['Показатель КРС', 'Физиологическая норма', 'Примечание'],
    normsRows: [
      ['Температура тела (ректально)', '37,5 – 39,5 °C', 'Термометрия утром'],
      ['Частота пульса (взрослые)', '50 – 80 уд/мин', 'Хвостовая артерия'],
      ['Сокращения рубца', '2 – 3 за 2 минуты', 'Голодная ямка слева'],
      ['Кислотность рубцовой среды', '6,4 – 6,9 pH', 'Оптимум клетчатки'],
    ],
    methodText:
      'Перед введением биопрепаратов проводят клиническую оценку: проверяют эластичность кожи, цвет видимых слизистых оболочек, аппетит и наличие жвачки.',
    scheme3Title: 'Схема 3. Лактационная кривая и структура рациона',
    scheme3Type: 'lactation_chart',
    practiceTitle: 'Клинический практикум ветфакультета',
    practiceItems: [
      '1. Выполнить безопасную фиксацию коровы и измерить пульс по лицевой или хвостовой артерии.',
      '2. Провести аускультацию рубца фонендоскопом и подсчитать число руминаций за 2 мин.',
      '3. Определить по схеме правильную точку для подкожной инъекции в области шеи.',
      '4. Составить суточный рацион дойной коровы (удой 24 кг/сут) с балансом переваримого протеина.',
    ],
  },
  greenhouse: {
    specialty: '35.02.05 Защищённый грунт и агрокибернетика',
    hours: '108 уч. часов · Умная теплица ОАК',
    leadTitle: 'Капельное питание и микроклимат',
    leadText:
      'Замкнутый гидропонный контур подаёт воду и растворённые соли строго по показаниям датчиков электропроводности (EC) и кислотности (pH). Это сокращает расход воды в 6–8 раз по сравнению с открытым грунтом.',
    scheme1Title: 'Схема 1. Контур фертигации и датчиков EC/pH',
    scheme1Type: 'fertigation',
    scheme2Title: 'Схема 2. Спектр фитоосвещения PAR (400–700 нм)',
    scheme2Type: 'par_spectrum',
    scheme2Note:
      'Светодиодные матрицы настраиваются под пики поглощения хлорофилла a и b: синий диапазон (450 нм) формирует компактный стебель и лист, красный (660 нм) ускоряет цветение и завязь.',
    normsTitle: 'Режимы микроклимата (томат / зелень)',
    normsCols: ['Параметр среды', 'Зеленные (NFT)', 'Томат на субстрате'],
    normsRows: [
      ['Электропроводность (EC)', '1,4 – 1,8 мСм/см', '2,4 – 3,0 мСм/см'],
      ['Кислотность раствора (pH)', '5,6 – 6,0', '5,5 – 5,8'],
      ['Температура день / ночь', '21 °C / 17 °C', '24 °C / 18 °C'],
      ['Концентрация CO₂', '650 – 800 ppm', '800 – 1000 ppm'],
    ],
    methodText:
      'Автоматический миксер каждые 15 минут считывает обратный дренаж. При росте EC выше уставки подаётся чистая вода, при снижении — дозируются маточные баки A и B.',
    scheme3Title: 'Схема 3. Многоярусный лоток гидропоники NFT',
    scheme3Type: 'nft_hydro',
    practiceTitle: 'Практикум в теплице колледжа',
    practiceItems: [
      '1. Откалибровать портативный кондуктометр и pH-метр по буферным растворам 4.01 и 6.86.',
      '2. Приготовить рабочий раствор из маточных концентратов А (кальциевая селитра) и Б (NPK+Mg).',
      '3. Настроить уклон гидропонного желоба NFT (1,5%) и проверить расход 2 л/мин.',
      '4. Задать 16-часовой фотопериод и суточный профиль CO₂ на контроллере микроклимата.',
    ],
  },
  campus: {
    specialty: 'ГАОУСПО «ОАК» · Паспорт учебного комплекса',
    hours: 'Подготовка кадров для АПК региона',
    leadTitle: 'Инфраструктура колледжа «ОАК»',
    leadText:
      'Аграрный колледж объединяет теоретические аудитории с реальным производством: собственным опытным полем 120 га, машинно-тракторным двором, учебной ветклиникой и теплицей-лабораторией.',
    scheme1Title: 'Схема 1. План-схема учебно-производственного кампуса',
    scheme1Type: 'campus_map',
    scheme2Title: 'Схема 2. Траектория практики студента (1–4 курс)',
    scheme2Type: 'study_track',
    scheme2Note:
      'От базовых дисциплин 1-го курса студенты последовательно переходят к слесарным и лабораторным модулям, полевой посевной практике и дипломным проектам на базе агропредприятий.',
    normsTitle: 'Ведущие специальности ГАОУСПО «ОАК»',
    normsCols: ['Код', 'Специальность', 'Срок / База'],
    normsRows: [
      ['35.02.05', 'Агрономия', '3 г. 10 мес. (9 кл.)'],
      ['35.02.16', 'Эксплуатация и ремонт с/х техники', '3 г. 10 мес. (9 кл.)'],
      ['36.02.01', 'Ветеринария', '3 г. 10 мес. (9 кл.)'],
      ['36.02.02', 'Зоотехния и животноводство', '2 г. 10 мес. (11 кл.)'],
    ],
    methodText:
      'Каждый выпускник проходит демонстрационный экзамен по стандартам профессионального мастерства на площадках учебного полигона колледжа.',
    scheme3Title: 'Схема 3. Распределение часов теории и практики (%)',
    scheme3Type: 'oak_hours',
    practiceTitle: 'Памятка первокурсника «ОАК»',
    practiceItems: [
      '1. Посетить вводный инструктаж по технике безопасности в корпусе №1 и на мехдворе.',
      '2. Записаться в профильные кружки: «Точное земледелие», «Ветхирургия», «Сити-фермерство».',
      '3. Освоить электронную 3D-библиотеку пособий для подготовки к лабораторным работам.',
      '4. Принять участие в осеннем учёте урожайности на опытных делянках колледжа.',
    ],
  },
};

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawArrow(ctx, x1, y1, x2, y2, color = '#101210', width = 2.5) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const head = 11;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBoxNode(ctx, x, y, w, h, title, sub = '', fill = '#FFFFFF', stroke = '#101210', titleCol = '#101210') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = titleCol;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 18px "Onest", "Inter", sans-serif';
  ctx.fillText(title, x + w / 2, sub ? y + h * 0.38 : y + h / 2, w - 16);
  if (sub) {
    ctx.font = '500 14px "Inter", "Onest", sans-serif';
    ctx.globalAlpha = 0.72;
    ctx.fillText(sub, x + w / 2, y + h * 0.70, w - 16);
  }
  ctx.restore();
}

function drawAgroScheme(ctx, schemeType, x, y, w, h, accent) {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(29,29,31,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  const px = x + 22;
  const py = y + 20;
  const pw = w - 44;
  const ph = h - 40;

  if (schemeType === 'soil_profile') {
    const layers = [
      { label: 'Апах (0–28 см) · Пахотный', meta: 'Гумус 6,8%', col: '#3B2B1C', text: '#FFF', frac: 0.27 },
      { label: 'A1 (28–60 см) · Гумусовый', meta: 'Зернистая структура', col: '#5C432B', text: '#FFF', frac: 0.26 },
      { label: 'B (60–95 см) · Переходный', meta: 'Карбонатные жилки', col: '#8D6E48', text: '#FFF', frac: 0.25 },
      { label: 'C (> 95 см) · Лёссовидный суглинок', meta: 'Материнская порода', col: '#C4A87E', text: '#101210', frac: 0.22 },
    ];
    let cy = py;
    for (const l of layers) {
      const lh = Math.round(ph * l.frac) - 4;
      ctx.fillStyle = l.col;
      ctx.beginPath();
      ctx.roundRect(px + 48, cy, pw - 56, lh, 8);
      ctx.fill();
      ctx.fillStyle = l.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 18px "Onest", "Inter", sans-serif';
      ctx.fillText(l.label, px + 64, cy + lh * 0.45, pw - 230);
      ctx.textAlign = 'right';
      ctx.font = '500 15px "Inter", "Onest", sans-serif';
      ctx.fillText(l.meta, px + pw - 24, cy + lh * 0.45, 180);
      cy += lh + 6;
    }
    // Depth ruler
    ctx.strokeStyle = '#101210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 34, py);
    ctx.lineTo(px + 34, py + ph);
    ctx.stroke();
    ctx.fillStyle = '#101210';
    ctx.textAlign = 'right';
    ctx.font = '500 13px "Inter", "Onest", sans-serif';
    ['0', '30', '60', '100', '120'].forEach((lbl, idx) => {
      const ry = py + (ph * idx) / 4;
      ctx.fillText(lbl, px + 26, ry);
    });
  } else if (schemeType === 'crop_rotation') {
    const bw = pw * 0.40;
    const bh = ph * 0.36;
    drawBoxNode(ctx, px, py, bw, bh, 'ПОЛЕ 1: ЧИСТЫЙ ПАР', 'Накопление влаги N0', '#F8F6F0', accent);
    drawBoxNode(ctx, px + pw - bw, py, bw, bh, 'ПОЛЕ 2: ОЗИМАЯ ПШЕНИЦА', 'Урожайность 52 ц/га', '#FFFBEB', accent);
    drawBoxNode(ctx, px + pw - bw, py + ph - bh, bw, bh, 'ПОЛЕ 3: КУКУРУЗА / ПРОПАШНЫЕ', 'Междурядная культивация', '#F0FDF4', '#15803D');
    drawBoxNode(ctx, px, py + ph - bh, bw, bh, 'ПОЛЕ 4: ЯРОВОЙ ЯЧМЕНЬ', 'Покровное земледелие', '#F5F5F7', '#101210');
    drawArrow(ctx, px + bw + 8, py + bh / 2, px + pw - bw - 8, py + bh / 2, accent, 3);
    drawArrow(ctx, px + pw - bw / 2, py + bh + 8, px + pw - bw / 2, py + ph - bh - 8, accent, 3);
    drawArrow(ctx, px + pw - bw - 8, py + ph - bh / 2, px + bw + 8, py + ph - bh / 2, '#15803D', 3);
    drawArrow(ctx, px + bw / 2, py + ph - bh - 8, px + bw / 2, py + bh + 8, '#101210', 3);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.font = '700 16px "Inter", "Onest", sans-serif';
    ctx.fillText('ЦИКЛ 4 ГОДА', px + pw / 2, py + ph / 2);
  } else if (schemeType === 'harvester_flow') {
    const bw = pw * 0.27;
    const bh = ph * 0.34;
    drawBoxNode(ctx, px, py + 12, bw, bh, '1. ЖАТКА', 'Срез стеблей', '#FFF7ED', accent);
    drawBoxNode(ctx, px + pw * 0.36, py + 12, bw, bh, '2. БАРАБАН', '850 об/мин · Обмолот', '#101210', '#101210', '#FFFFFF');
    drawBoxNode(ctx, px + pw * 0.72, py + 12, bw, bh, '3. СОЛОМОТРЯС', 'Выход соломы', '#F5F5F7', '#101210');
    drawBoxNode(ctx, px + pw * 0.36, py + ph - bh - 8, bw, bh, '4. РЕШЁТА ОЧИСТКИ', 'Воздушный поток', '#FFFFFF', accent);
    drawBoxNode(ctx, px + pw * 0.72, py + ph - bh - 8, bw, bh, '5. БУНКЕР ЗЕРНА', 'Датчик потерь <1,2%', '#FEF3C7', accent);
    drawArrow(ctx, px + bw + 4, py + 12 + bh / 2, px + pw * 0.36 - 4, py + 12 + bh / 2, accent, 3);
    drawArrow(ctx, px + pw * 0.36 + bw + 4, py + 12 + bh / 2, px + pw * 0.72 - 4, py + 12 + bh / 2, '#101210', 3);
    drawArrow(ctx, px + pw * 0.50, py + 12 + bh + 4, px + pw * 0.50, py + ph - bh - 12, accent, 3);
    drawArrow(ctx, px + pw * 0.36 + bw + 4, py + ph - bh / 2 - 8, px + pw * 0.72 - 4, py + ph - bh / 2 - 8, accent, 3);
  } else if (schemeType === 'hydraulics') {
    const bw = pw * 0.28;
    const bh = ph * 0.34;
    drawBoxNode(ctx, px, py + 10, bw, bh, 'ГИДРОБАК', 'Масло МГЕ-46В', '#F5F5F7', '#101210');
    drawBoxNode(ctx, px + pw * 0.36, py + 10, bw, bh, 'НАСОС НШ-32', 'Подача 20 МПа', '#FFF7ED', accent);
    drawBoxNode(ctx, px + pw * 0.72, py + 10, bw, bh, 'РАСПРЕДЕЛИТЕЛЬ', 'Р-80 (3 секции)', '#101210', '#101210', '#FFF');
    drawBoxNode(ctx, px + pw * 0.52, py + ph - bh - 8, bw * 1.45, bh, 'ГИДРОЦИЛИНДР + НАВЕСКА', 'Подъём / опускание орудий МТЗ', '#FFFFFF', accent);
    drawArrow(ctx, px + bw + 4, py + 10 + bh / 2, px + pw * 0.36 - 4, py + 10 + bh / 2, '#101210', 3);
    drawArrow(ctx, px + pw * 0.36 + bw + 4, py + 10 + bh / 2, px + pw * 0.72 - 4, py + 10 + bh / 2, accent, 3);
    drawArrow(ctx, px + pw * 0.86, py + 10 + bh + 4, px + pw * 0.86, py + ph - bh - 12, accent, 3);
    drawArrow(ctx, px + pw * 0.50, py + ph - bh - 8, px + bw * 0.5, py + 10 + bh + 6, '#6E6E73', 2.5);
  } else if (schemeType === 'seed_anatomy') {
    const cx = px + pw * 0.38;
    const cy = py + ph * 0.52;
    ctx.fillStyle = '#F5DEB3';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, pw * 0.25, ph * 0.40, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Endosperm & embryo zones
    ctx.fillStyle = '#FAF5E4';
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy - 18, pw * 0.19, ph * 0.27, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(cx + 36, cy + ph * 0.21, pw * 0.08, ph * 0.11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Callouts on right
    const callouts = [
      ['1. Оболочка (отруби)', cy - ph * 0.26],
      ['2. Алейроновый слой (белок)', cy - ph * 0.10],
      ['3. Крахмалистый эндосперм (82%)', cy + ph * 0.06],
      ['4. Щиток и зародыш с корешком', cy + ph * 0.24],
    ];
    ctx.textAlign = 'left';
    ctx.font = '600 16px "Onest", "Inter", sans-serif';
    for (const [txt, ly] of callouts) {
      ctx.fillStyle = '#101210';
      ctx.fillText(txt, px + pw * 0.58, ly, pw * 0.42);
      drawArrow(ctx, px + pw * 0.56, ly, cx + 48, ly, accent, 2);
    }
  } else if (schemeType === 'photosynthesis') {
    drawBoxNode(ctx, px + pw * 0.26, py + 8, pw * 0.48, ph * 0.28, 'КРОНА И ЛИСТ (ХЛОРОПЛАСТЫ)', 'hν + 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', '#DCFCE7', '#15803D');
    drawBoxNode(ctx, px, py + ph * 0.58, pw * 0.44, ph * 0.34, 'КСИЛЕМА (ВОСХОДЯЩИЙ ТОК)', 'Вода H₂O + соли NPK от корня', '#FFFFFF', '#0284C7');
    drawBoxNode(ctx, px + pw * 0.56, py + ph * 0.58, pw * 0.44, ph * 0.34, 'ФЛОЭМА (НИСХОДЯЩИЙ ТОК)', 'Сахара и аминокислоты в колос', '#FEF3C7', '#D97706');
    drawArrow(ctx, px + pw * 0.25, py + ph * 0.56, px + pw * 0.38, py + ph * 0.29, '#0284C7', 3);
    drawArrow(ctx, px + pw * 0.62, py + ph * 0.29, px + pw * 0.75, py + ph * 0.56, '#D97706', 3);
  } else if (schemeType === 'cow_stomach') {
    const chambers = [
      ['1. РУБЕЦ', '180 л · Микрофлора', 0.0, 0.20, '#FDE8E8'],
      ['2. СЕТКА', '10 л · Сортировка', 0.26, 0.55, '#FEF2F2'],
      ['3. КНИЖКА', '18 л · Всасывание воды', 0.52, 0.20, '#FFFFFF'],
      ['4. СЫЧУГ', '15 л · Ферменты HCl', 0.76, 0.55, '#FEE2E2'],
    ];
    const bw = pw * 0.22;
    const bh = ph * 0.36;
    chambers.forEach(([title, sub, rx, ry, col], i) => {
      const bx = px + pw * rx;
      const by = py + ph * ry;
      drawBoxNode(ctx, bx, by, bw, bh, title, sub, col, accent);
      if (i < chambers.length - 1) {
        const next = chambers[i + 1];
        drawArrow(ctx, bx + bw + 4, by + bh / 2, px + pw * next[2] - 4, py + ph * next[3] + bh / 2, accent, 3);
      }
    });
  } else if (schemeType === 'vet_points') {
    // Schematic bovine outline + clinical check zones
    const ox = px + pw * 0.14;
    const oy = py + ph * 0.28;
    const ow = pw * 0.72;
    const oh = ph * 0.48;
    ctx.strokeStyle = '#101210';
    ctx.fillStyle = '#FAF5F2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(ox, oy, ow, oh * 0.72, 28);
    ctx.fill();
    ctx.stroke();
    // Neck + head left
    ctx.beginPath();
    ctx.roundRect(ox - 68, oy + 12, 80, 56, 14);
    ctx.fill();
    ctx.stroke();
    // Legs
    ctx.fillStyle = '#101210';
    ctx.fillRect(ox + 26, oy + oh * 0.72, 16, oh * 0.28);
    ctx.fillRect(ox + ow - 44, oy + oh * 0.72, 16, oh * 0.28);
    const pts = [
      ['В/В (Ярёмная вена)', ox - 10, oy + 44, '#2563EB'],
      ['В/М (Шея)', ox + ow * 0.20, oy + 36, accent],
      ['Аускультация рубца', ox + ow * 0.52, oy + 62, '#15803D'],
      ['Термометрия', ox + ow * 0.96, oy + 32, '#101210'],
    ];
    for (const [label, tx, ty, col] of pts) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 14px "Onest", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, tx, ty < oy + 50 ? py + 18 : py + ph - 8);
    }
  } else if (schemeType === 'fertigation') {
    const bw = pw * 0.28;
    const bh = ph * 0.32;
    drawBoxNode(ctx, px, py + 12, bw, bh, 'БАКИ А и Б', 'Растворы NPK + Ca', '#F0FDF4', '#16A34A');
    drawBoxNode(ctx, px + pw * 0.36, py + 12, bw, bh, 'МИКСЕР EC / pH', 'EC 1.8 · pH 5.8', '#101210', '#101210', '#FFFFFF');
    drawBoxNode(ctx, px + pw * 0.72, py + 12, bw, bh, 'КАПЕЛЬНИЦЫ', 'Подача в мат', '#DCFCE7', '#16A34A');
    drawBoxNode(ctx, px + pw * 0.22, py + ph - bh - 8, pw * 0.56, bh, 'КОНТРОЛЛЕР МИКРОКЛИМАТА', 'Датчики t°, влажности, CO₂ и дренажа', '#FFFFFF', accent);
    drawArrow(ctx, px + bw + 4, py + 12 + bh / 2, px + pw * 0.36 - 4, py + 12 + bh / 2, '#16A34A', 3);
    drawArrow(ctx, px + pw * 0.36 + bw + 4, py + 12 + bh / 2, px + pw * 0.72 - 4, py + 12 + bh / 2, '#16A34A', 3);
    drawArrow(ctx, px + pw * 0.50, py + ph - bh - 8, px + pw * 0.50, py + 12 + bh + 6, accent, 3);
  } else if (schemeType === 'par_spectrum') {
    // Draw twin peaks blue 450nm and red 660nm chlorophyll absorption curves
    ctx.strokeStyle = '#101210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 20, py + ph - 32);
    ctx.lineTo(px + pw - 10, py + ph - 32);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const sx = px + 24 + t * (pw - 48);
      const bluePeak = Math.exp(-Math.pow((t - 0.18) / 0.10, 2)) * 0.85;
      const redPeak = Math.exp(-Math.pow((t - 0.82) / 0.11, 2)) * 0.94;
      const val = Math.max(bluePeak, redPeak);
      const sy = py + ph - 36 - val * (ph - 62);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#2563EB';
    ctx.font = '700 16px "Inter", "Onest", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('450 нм (Синий)', px + pw * 0.24, py + 24);
    ctx.fillStyle = '#DC2626';
    ctx.fillText('660 нм (Красный)', px + pw * 0.78, py + 24);
    ctx.fillStyle = '#6E6E73';
    ctx.font = '500 14px "Inter", "Onest", sans-serif';
    ctx.fillText('400 нм', px + 40, py + ph - 8);
    ctx.fillText('550 нм', px + pw * 0.50, py + ph - 8);
    ctx.fillText('700 нм PAR', px + pw - 50, py + ph - 8);
  } else if (schemeType === 'campus_map') {
    const bw = pw * 0.45;
    const bh = ph * 0.28;
    drawBoxNode(ctx, px, py + 6, bw, bh, 'КОРПУС №1 · ЛАБОРАТОРИИ', 'Почвоведение, ботаника, ИТ', '#F5F5F7', '#101210');
    drawBoxNode(ctx, px + pw - bw, py + 6, bw, bh, 'УЧЕБНАЯ ВЕТКЛИНИКА', 'Анатомия, ферма КРС', '#FEF2F2', '#B91C1C');
    drawBoxNode(ctx, px, py + ph - bh - 6, bw, bh, 'МЕХДВОР И ПОЛИГОН', 'МТЗ, комбайны, RTK-GPS', '#FFF7ED', '#EA580C');
    drawBoxNode(ctx, px + pw - bw, py + ph - bh - 6, bw, bh, 'ОПЫТНОЕ ПОЛЕ 120 га', 'Севообороты и теплица 4.0', '#F0FDF4', '#15803D');
    drawArrow(ctx, px + bw + 4, py + bh / 2 + 6, px + pw - bw - 4, py + bh / 2 + 6, '#101210', 2.5);
    drawArrow(ctx, px + bw / 2, py + bh + 10, px + bw / 2, py + ph - bh - 10, accent, 2.5);
    drawArrow(ctx, px + pw - bw / 2, py + bh + 10, px + pw - bw / 2, py + ph - bh - 10, '#15803D', 2.5);
  } else if (schemeType === 'study_track') {
    const courses = [
      ['1 КУРС', 'Основы ботаники'],
      ['2 КУРС', 'Учебные мастерские'],
      ['3 КУРС', 'Полевая практика'],
      ['4 КУРС', 'Диплом и ДЭ ОАК'],
    ];
    const bw = pw * 0.21;
    const bh = ph * 0.56;
    courses.forEach(([c, d], idx) => {
      const bx = px + idx * (pw * 0.26);
      drawBoxNode(ctx, bx, py + ph * 0.20, bw, bh, c, d, idx === 3 ? '#FEF3C7' : '#FFFFFF', accent);
      if (idx < 3) drawArrow(ctx, bx + bw + 3, py + ph * 0.48, bx + pw * 0.26 - 3, py + ph * 0.48, accent, 2.5);
    });
  } else {
    // Bar / Stage fallback chart (npk_bars, rtk_gps, bbch_scale, lactation_chart, nft_hydro, oak_hours)
    const seriesMap = {
      npk_bars: [['Всходы', 0.28], ['Кущение', 0.58], ['Трубкование', 0.92], ['Налив зерна', 0.64]],
      rtk_gps: [['Проход 1', 0.85], ['Проход 2', 0.85], ['Разворот', 0.45], ['Точность 2см', 0.95]],
      bbch_scale: [['09 Всходы', 0.22], ['21 Кущение', 0.48], ['31 Трубка', 0.74], ['89 Спелость', 0.96]],
      lactation_chart: [['1–2 мес', 0.82], ['3 мес пик', 0.96], ['6 мес', 0.74], ['9 мес', 0.52]],
      nft_hydro: [['Бак 180л', 0.60], ['Насос 2л', 0.75], ['Лоток 1.5%', 0.90], ['Дренаж', 0.55]],
      oak_hours: [['Лекции', 0.42], ['Лаборатория', 0.68], ['Полигон', 0.88], ['Хозяйство', 0.95]],
    };
    const bars = seriesMap[schemeType] || seriesMap.npk_bars;
    const barW = pw * 0.16;
    const gap = (pw - bars.length * barW) / (bars.length + 1);
    bars.forEach(([label, val], idx) => {
      const bx = px + gap + idx * (barW + gap);
      const bh = Math.round((ph - 54) * val);
      const by = py + ph - 32 - bh;
      ctx.fillStyle = idx === 2 ? accent : '#101210';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, bh, 8);
      ctx.fill();
      ctx.fillStyle = '#101210';
      ctx.textAlign = 'center';
      ctx.font = '600 15px "Onest", "Inter", sans-serif';
      ctx.fillText(label, bx + barW / 2, py + ph - 10, barW + 18);
      ctx.fillStyle = accent;
      ctx.font = '700 15px "Inter", "Onest", sans-serif';
      ctx.fillText(`${Math.round(val * 100)}%`, bx + barW / 2, by - 14);
    });
  }

  ctx.restore();
}

export function drawBookPageCanvas(canvas, spec, spreadImg, pageIndex = 1) {
  const W = 960;
  const H = 1280;
  const DPR = 1.75;
  const targetW = Math.round(W * DPR);
  const targetH = Math.round(H * DPR);
  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const topic = spec.schemeTopic || 'agronomy';
  const data = TOPIC_CONTENT[topic] || TOPIC_CONTENT.agronomy;
  const accent = spec.accentColor || '#D97706';

  ctx.fillStyle = spec.pageColor || '#F6F3EB';
  ctx.fillRect(0, 0, W, H);

  const isLeftPage = pageIndex % 2 === 0;
  const headerLabel = (spec.title || 'ФОЛИО ОАК').toUpperCase();
  const pageNumLabel = pageIndex === 0 ? 'ТИТУЛ' : `СТР. 0${pageIndex}`;

  // Running header
  ctx.fillStyle = '#101210';
  ctx.globalAlpha = 0.56;
  ctx.font = '600 18px "Inter", "Onest", sans-serif';
  if (isLeftPage) {
    ctx.textAlign = 'left';
    ctx.fillText(pageNumLabel, 68, 62);
    ctx.textAlign = 'right';
    ctx.fillText('ГАОУСПО «ОАК» · АГРАРНЫЙ КОЛЛЕДЖ', W - 68, 62, 540);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(headerLabel, 68, 62, 540);
    ctx.textAlign = 'right';
    ctx.fillText(pageNumLabel, W - 68, 62);
  }
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.16;
  ctx.fillRect(68, 86, W - 136, 2);
  ctx.globalAlpha = 1;

  if (pageIndex === 0) {
    // Inside Front Cover — College Course Passport
    ctx.fillStyle = accent;
    ctx.fillRect(68, 150, 96, 6);
    ctx.fillStyle = '#101210';
    ctx.font = '700 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(spec.title || 'АГРОНОМИЯ', 68, 224, W - 136);
    ctx.font = '500 26px "Onest", "Inter", sans-serif';
    ctx.fillStyle = '#262A24';
    ctx.fillText(spec.subtitle || data.leadTitle, 68, 276, W - 136);

    drawBoxNode(ctx, 68, 340, W - 136, 150, 'ГАОУСПО «ОАК» · АГРАРНЫЙ КОЛЛЕДЖ', `${data.specialty} · ${data.hours}`, '#FFFFFF', accent);

    ctx.fillStyle = '#101210';
    ctx.font = '700 24px "Onest", "Inter", sans-serif';
    ctx.fillText('Оглавление учебного модуля', 68, 556);
    const toc = [
      ['Разворот 1 (стр. 01)', `${data.leadTitle} + Схема №1`],
      ['Разворот 2 (стр. 02–03)', `${data.scheme2Title} + Нормативы`],
      ['Разворот 3 (стр. 04–05)', `${data.scheme3Title} + Практикум`],
    ];
    toc.forEach(([r, d], idx) => {
      const y = 608 + idx * 82;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(29,29,31,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(68, y, W - 136, 64, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.font = '700 18px "Inter", "Onest", sans-serif';
      ctx.fillText(r, 92, y + 38);
      ctx.fillStyle = '#101210';
      ctx.font = '600 20px "Onest", "Inter", sans-serif';
      ctx.fillText(d, 370, y + 38, W - 470);
    });

    ctx.fillStyle = '#6E6E73';
    ctx.font = '500 20px "Onest", "Inter", sans-serif';
    const hint = wrapLines(ctx, 'Нажимайте «Следующая страница →» или стрелки клавиатуры для интерактивного перелистывания.', W - 136);
    hint.forEach((line, idx) => ctx.fillText(line, 68, 930 + idx * 32));
  } else if (pageIndex === 1) {
    // Page 1: Title + Readable Lecture + Scheme 1
    ctx.fillStyle = '#101210';
    ctx.font = '700 52px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.leadTitle, 68, 152, W - 136);
    ctx.fillStyle = accent;
    ctx.fillRect(68, 174, 88, 5);

    ctx.fillStyle = '#101210';
    ctx.font = '500 26px "Onest", "Inter", sans-serif';
    const lines = wrapLines(ctx, data.leadText, W - 136);
    lines.forEach((line, i) => ctx.fillText(line, 68, 222 + i * 36));

    ctx.fillStyle = '#101210';
    ctx.font = '700 25px "Onest", "Inter", sans-serif';
    ctx.fillText(data.scheme1Title, 68, 434, W - 136);
    drawAgroScheme(ctx, data.scheme1Type, 68, 464, W - 136, 560, accent);

    ctx.fillStyle = '#3B4039';
    ctx.font = '600 19px "Onest", "Inter", sans-serif';
    ctx.fillText('Переверните страницу, чтобы открыть технологическую схему →', 68, 1180, W - 136);
  } else if (pageIndex === 2) {
    // Page 2: Large Scheme 2 + Explanation
    ctx.fillStyle = '#101210';
    ctx.font = '700 34px "Onest", "Inter", sans-serif';
    ctx.fillText(data.scheme2Title, 68, 152, W - 136);

    drawAgroScheme(ctx, data.scheme2Type, 68, 188, W - 136, 620, accent);

    ctx.fillStyle = accent;
    ctx.fillRect(68, 845, 72, 4);
    ctx.fillStyle = '#101210';
    ctx.font = '700 25px "Onest", "Inter", sans-serif';
    ctx.fillText('Пояснение к схеме', 68, 892);
    ctx.font = '500 25px "Onest", "Inter", sans-serif';
    ctx.fillStyle = '#191C18';
    const noteLines = wrapLines(ctx, data.scheme2Note, W - 136);
    noteLines.forEach((line, i) => ctx.fillText(line, 68, 938 + i * 36));
  } else if (pageIndex === 3) {
    // Page 3: Norms Table + Method
    ctx.fillStyle = '#101210';
    ctx.font = '700 35px "Onest", "Inter", sans-serif';
    ctx.fillText(data.normsTitle, 68, 154, W - 136);

    const tx = 68;
    const ty = 196;
    const tw = W - 136;
    const rowH = 92;
    // Header row
    ctx.fillStyle = '#101210';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 19px "Onest", "Inter", sans-serif';
    ctx.fillText(data.normsCols[0], tx + 22, ty + 38);
    ctx.fillText(data.normsCols[1], tx + tw * 0.48, ty + 38);
    ctx.fillText(data.normsCols[2], tx + tw * 0.76, ty + 38);

    data.normsRows.forEach((row, rIdx) => {
      const ry = ty + 72 + rIdx * rowH;
      ctx.fillStyle = rIdx % 2 === 0 ? '#FFFFFF' : 'rgba(255,255,255,0.72)';
      ctx.strokeStyle = 'rgba(24,28,23,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tx, ry, tw, rowH - 8, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#101210';
      ctx.font = '600 20px "Onest", "Inter", sans-serif';
      ctx.fillText(row[0], tx + 20, ry + 48, tw * 0.43);
      ctx.fillStyle = accent;
      ctx.font = '700 22px "Inter", "Onest", sans-serif';
      ctx.fillText(row[1], tx + tw * 0.48, ry + 48, tw * 0.25);
      ctx.fillStyle = '#262A24';
      ctx.font = '600 19px "Onest", "Inter", sans-serif';
      ctx.fillText(row[2], tx + tw * 0.76, ry + 48, tw * 0.22);
    });

    ctx.fillStyle = '#101210';
    ctx.font = '700 25px "Onest", "Inter", sans-serif';
    ctx.fillText('Методика контроля', 68, 700);
    ctx.font = '500 25px "Onest", "Inter", sans-serif';
    ctx.fillStyle = '#191C18';
    const mLines = wrapLines(ctx, data.methodText, W - 136);
    mLines.forEach((line, i) => ctx.fillText(line, 68, 746 + i * 36));
  } else if (pageIndex === 4) {
    // Page 4: Scheme 3 + Visual Plate
    ctx.fillStyle = '#101210';
    ctx.font = '700 32px "Onest", "Inter", sans-serif';
    ctx.fillText(data.scheme3Title, 68, 152, W - 136);
    drawAgroScheme(ctx, data.scheme3Type, 68, 194, W - 136, 560, accent);

    if (spreadImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(68, 790, 260, 320, 14);
      ctx.clip();
      ctx.drawImage(spreadImg, 68, 790, 260, 320);
      ctx.restore();
      ctx.fillStyle = '#101210';
      ctx.font = '700 22px "Onest", "Inter", sans-serif';
      ctx.fillText('Иллюстрация модуля ОАК', 356, 845, W - 424);
      ctx.fillStyle = '#262A24';
      ctx.font = '500 20px "Onest", "Inter", sans-serif';
      const cap = wrapLines(ctx, `Учебная база: ${data.specialty}. Материалы используются на лабораторно-практических занятиях.`, W - 424);
      cap.forEach((line, i) => ctx.fillText(line, 356, 892 + i * 32));
    }
  } else {
    // Page 5: Practice Assignment
    ctx.fillStyle = '#101210';
    ctx.font = '700 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.practiceTitle, 68, 158, W - 136);
    ctx.fillStyle = accent;
    ctx.fillRect(68, 182, 88, 5);

    data.practiceItems.forEach((item, idx) => {
      const cardY = 230 + idx * 185;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(29,29,31,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(68, cardY, W - 136, 155, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#101210';
      ctx.font = '500 24px "Onest", "Inter", sans-serif';
      const itemLines = wrapLines(ctx, item, W - 188);
      itemLines.forEach((line, li) => ctx.fillText(line, 96, cardY + 52 + li * 35));
    });

    ctx.fillStyle = accent;
    ctx.font = '700 18px "Inter", "Onest", sans-serif';
    ctx.fillText('УТВЕРЖДЕНО · ЦМК АГРОПРОМЫШЛЕННЫХ ДИСЦИПЛИН «ОАК» · 2026', 68, 1150, W - 136);
  }

  // Soft binding crease shadow along inner spine edge (kept light for crisp edge legibility)
  const gutter = isLeftPage
    ? ctx.createLinearGradient(W - 42, 0, W, 0)
    : ctx.createLinearGradient(0, 0, 42, 0);
  if (isLeftPage) {
    gutter.addColorStop(0, 'rgba(0,0,0,0)');
    gutter.addColorStop(0.65, 'rgba(0,0,0,0.04)');
    gutter.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = gutter;
    ctx.fillRect(W - 42, 0, 42, H);
  } else {
    gutter.addColorStop(0, 'rgba(0,0,0,0.14)');
    gutter.addColorStop(0.35, 'rgba(0,0,0,0.04)');
    gutter.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gutter;
    ctx.fillRect(0, 0, 42, H);
  }
}
