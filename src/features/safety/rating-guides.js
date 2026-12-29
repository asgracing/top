// Explanations of both ratings, opened from the home page and from the rating windows.
import {rankTable} from '../../ui/elo-rank.js';
import {tr} from '../../ui/format.js';

const section = parts => parts.map(([title, text]) => `<h4>${title}</h4><p>${text}</p>`).join('');

export const eloGuide = () => `<section class="stage-help"><h3>${tr('Как работает ELO V3', 'How ELO V3 works')}</h3>` + section([
  [
    tr('Первые три гонки', 'Your first three races'),
    tr(
      'Вы начинаете с 1 000 ELO. Для калибровки нужны три гонки хотя бы с двумя зачётными машинами в вашем сплите. После первых двух рейтинг остаётся 1 000. После третьей система определяет стартовый рейтинг по результатам всех трёх гонок.',
      'Start at 1,000 ELO. Calibration takes three races with at least two classified cars in your split. Your rating stays at 1,000 for the first two. All three results determine your initial rating after race three.',
    ),
  ],
  [
    tr('Как формируются сплиты', 'How splits are formed'),
    tr(
      'Все едут вместе, но у каждого класса свой зачёт. До 20 зачётных машин включительно это один сплит. От 21 машины их сортируют по ELO до гонки, от высокого к низкому. Для экипажа берут средний рейтинг пилотов. В первом сплите собираются машины с самым высоким ELO.',
      'Cars race together but each class is scored separately. Up to 20 classified cars form one split. With 21 or more, cars are sorted by pre-race ELO, highest first. A crew uses the average of its drivers’ ratings. Split 1 has the highest ratings.',
    ) +
      '</p><p>' +
      tr(
        'После разделения в каждом сплите от 10 до 20 машин, ориентир — 16. При выборе границ система учитывает разрывы в рейтинге. Размеры групп отличаются максимум на четыре машины.',
        'Each group in a divided class has 10 to 20 cars, aiming for 16. Rating gaps help determine the boundaries. Group sizes differ by at most four cars.',
      ),
  ],
  [
    tr('Шестой в гонке, первый в сплите', 'Sixth overall, first in your split'),
    tr(
      'Если все пять машин впереди из другого сплита, вы выиграли свой. Для ELO вас сравнят только с соперниками вашего сплита. Общее место остаётся в протоколе.',
      'If the five cars ahead are all in another split, you won yours. Only your split counts for ELO. The results still show your overall position.',
    ),
  ],
  [
    tr('Что меняет рейтинг после калибровки', 'What changes your rating after calibration'),
    tr(
      'С четвёртой гонки система сравнивает долю соперников, которых вы опередили, с ожидаемой по рейтингу до старта. Выше ожиданий — прибавка, ниже — потеря. Поэтому одинаковое место в разных составах даёт разный результат. Влияют также опыт и размер сплита. Нижняя граница — 800 ELO.',
      'From race four, the share of rivals you beat is compared with the share expected from pre-race ratings. Beating expectations earns ELO, falling short costs ELO. The same finish can give different results depending on the field, experience and split size. The minimum is 800 ELO.',
    ),
  ],
  [
    tr('Часовые гонки и бонус за позиции', 'Hourly races and position bonus'),
    tr(
      'В Hourly базовую прибавку умножают на 1,5, а потерю делят на 1,5. Затем можно получить до 18 ELO за чистый выигрыш позиций. Бонус доступен и в обычных гонках. Потерянные позиции уменьшают бонус без отдельного штрафа.',
      'Hourly multiplies the base gain by 1.5 or divides the loss by 1.5. A bonus of up to 18 ELO for net positions gained can then apply, including in ordinary races. Lost places reduce the bonus without a separate penalty.',
    ) +
      '</p><p>' +
      tr(
        'Для бонуса нужно от 8 машин в сплите. Минимум у 80% машин сплита должен быть один пилот и известное стартовое место. Стартовые места этих машин не должны совпадать. Максимальная дистанция среди них должна быть от 3 кругов. Сравниваются пилоты с хронометражем, проехавшие не менее 90% этой дистанции.',
        'The bonus requires at least 8 cars in the split. Single-driver cars with confirmed, distinct grid positions must account for at least 80% of the split. The longest distance among them must be at least 3 laps. Only timed drivers completing at least 90% of that distance are compared.',
      ),
  ],
  [
    tr('Лучший круг', 'Best lap'),
    tr(
      'В гонках со стартом с 29.12.2026 20:00 МСК лучший круг сплита добавляет 10% к изменению ELO: +100 становится +110, а −100 становится −90. Нужен чистый круг и не меньше половины кругов лидера класса. Во время калибровки бонуса нет.',
      'In races started from 29 December 2026, 20:00 Moscow time, the best lap of the split adds 10% of the ELO change: +100 becomes +110, and −100 becomes −90. It needs a valid lap and at least half the laps of the class leader. There is no bonus during calibration.',
    ),
  ],
])
  + `<h4>${tr('Ранги ELO', 'ELO ranks')}</h4>${rankTable()}</section>`;

export const safetyGuide = () => '<section class="stage-help">' + section([
  [
    tr('Круги и дистанция', 'Laps and distance'),
    tr(
      'Если пилот участвовал в гонках до запуска системы, он начинает с 4,00 SR. При дебюте с момента запуска — с 3,00 SR. Засчитываются гонки с полным окном телеметрии. Доля чистых кругов — число валидных кругов пилота, делённое на число кругов лидера, максимум 100%. Из доли вычитаем 0,50. Результат умножаем на 0,20 при доле от 50% или на 0,10 ниже 50%. Добавляем 0,10 за дистанцию.',
      'Drivers who raced before launch start at 4.00 SR. Drivers making their debut at or after launch start at 3.00 SR. A complete telemetry window is required. Divide valid laps by leader laps, capped at 100%. Subtract 0.50 and multiply by 0.20 at or above 50%, or 0.10 below. Add 0.10 for distance.',
    ),
  ],
  [
    tr('Ранний сход', 'Early retirement'),
    tr(
      'В полном режиме до половины дистанции бонуса нет. Если красных кругов не было, вклад кругов равен нулю. Подтверждённые контакты и штрафы могут учитываться и при нуле кругов. В режиме с минимальной дистанцией до 50% изменение равно нулю.',
      'In full mode below half distance there is no bonus and no lap deduction without invalid laps. Verified incidents can count even with no completed laps. In minimum-distance mode below 50% the change is zero.',
    ),
  ],
  [
    tr('Контакты и повреждения', 'Contacts and damage'),
    tr(
      'Парный контакт стоит 0,02–0,05 SR, групповой — 0,01–0,02, удар о стену — 0,01–0,03. Стоимость зависит от роста повреждений. Односторонний контакт стоит 0,01 для зафиксированной стороны. За продолжение того же эпизода повторного списания нет.',
      'Paired contact costs 0.02–0.05 SR, group contact 0.01–0.02 and a wall impact 0.01–0.03 depending on damage growth. One-sided contact costs the recorded side 0.01. Follow-ups have no extra cost.',
    ),
  ],
  [
    tr('Штрафы ACC', 'ACC penalties'),
    tr(
      'Drive Through — 0,10 SR, за скорость на пит-лейне — 0,15. Stop & Go — 0,10–0,20. Дисквалификация — 0,30, за троллинг — 0,40. Штрафы временем после финиша учитываются отдельно.',
      'Drive Through costs 0.10 SR or 0.15 for pit speeding. Stop & Go costs 0.10–0.20. Disqualification costs 0.30 or 0.40 for trolling. Post-race time penalties are assessed separately.',
    ),
  ],
  [
    tr('Смена машины', 'Changing cars'),
    tr(
      'Все круги, контакты и штрафы пилота на разных машинах учитываются в одном результате SR. Контакты учитываются и при штрафе за троллинг. Повтор одной санкции на том же подтверждённом круге списывается один раз.',
      'All laps, contacts and penalties across your cars contribute to one SR result. Contacts still count alongside trolling penalties. Repeated observations of the same sanction on one confirmed lap count once.',
    ),
  ],
  [
    tr('Итог за гонку', 'Race total'),
    tr(
      'Из суммы за круги и дистанцию вычитаем контакты и штрафы. Только положительный итог Hourly и Endurance умножается по плану гонки. 1 час ×2, 2 часа ×3, 4 часа ×4, 8 часов ×5. Максимальное снижение за гонку — 0,50 SR. Итог округляется до сотых и ограничивается шкалой рейтинга.',
      'Subtract contacts and penalties from laps plus distance. Only positive Hourly and Endurance results scale with planned duration. 1h ×2, 2h ×3, 4h ×4, 8h ×5. A race can cost at most 0.50 SR. Round to hundredths and apply the rating limits.',
    ),
  ],
]) + '</section>';
