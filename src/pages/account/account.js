import { createAuthHeaderController } from "../../features/auth/header-auth.js?v=20261120supportnumber1";
import { createHttpClient } from "../../shared/http-client.js";
import { applyLocalizedNavigation, currentPageLanguageHref, resolvePageLocale, setPageLocale } from "../../shared/localized-page.js?v=20261007root1";
import { resolveRuntimeOverride } from "../../shared/runtime-config.js";
import { formatMoscowDateTime } from "../../shared/time.js?v=20260910msk1";
import { loadEntityDetail } from "../clubs-teams/detail-model.js";
import {
  ClubsTeamsCommandError,
  buildCreateEntityCommand,
  buildMembershipLeaveCommand,
  buildMembershipRequestCommand,
  buildMembershipResolveCommand,
  buildTeamClubDetachCommand,
  buildTeamClubInviteCommand,
  buildTeamClubRequestCommand,
  buildTeamClubResolveCommand,
  buildReviseEntityCommand,
  normalizeCommandResponse
} from "./clubs-teams-command-model.js?v=20261116paragraphs1";
import { createDeliveryStatus, followCommand } from "./clubs-teams-delivery.js?v=20261222clubs1";
import { MANAGE_COPY, mountManageTab, renderManagePanel } from "./clubs-teams-manage.js?v=20261222clubs1";
import { membershipActionId } from "../../features/auth/clubs-teams-auth-model.js?v=20261103clubs1";
import { canUploadEntityLogo, inspectLogoFile, LogoUploadError, normalizeAssetResponse } from "./logo-upload-model.js?v=20260813logo2";
import { mountDriverOverlayManager } from "../../../account/driver-overlay.js?v=20260927overlay1";
import { mountRaceNumberPicker } from "./race-number-picker.js?v=20261031retention1";
import { renderRaceNumberValidity, ensureRaceNumberValidityStyle } from "../../shared/race-number-validity.js?v=20261120supportnumber1";

const AUTH_BASE_URL = "https://auth.asgracing.ru";
const COPY = {
  en: {
    eyebrow: "Driver account",
    title: "Your ASG Racing profile",
    loading: "Loading account…",
    signedOut: "Sign in with Steam to open your driver account.",
    signIn: "Sign in to driver account",
    noProfile: "The ASG driver profile has not been linked yet.",
    number: "Race number",
    noNumber: "Number not assigned",
    pending: number => `Request for #${number} is awaiting moderation.`,
    profile: "Open driver profile",
    settings: "Profile settings",
    overview: "Profile overview",
    discord: "Discord",
    linked: "Linked",
    notLinked: "Not linked",
    clubsTeams: "Clubs & teams",
    clubsTeamsUnavailable: "Club and team management is temporarily unavailable.",
    clubsTeamsStale: "The membership snapshot is unavailable or out of date. Changes remain disabled until it is refreshed.",
    clubsTeamsEmpty: "You are not currently listed in a club or team.",
    clubsTeamsCatalog: "Open clubs and teams catalog",
    club: "Club",
    team: "Team",
    pendingOperations: "Pending operations",
    recentOperations: "Recent operations",
    pendingRevision: "Changes awaiting review",
    ctStatus_pending: "Pending",
    ctStatus_leased: "Processing",
    ctStatus_applied: "Applied",
    ctStatus_rejected: "Rejected",
    ctStatus_expired: "Expired",
    ctStatus_dead_letter: "Needs attention",
    ctStatus_approved: "Approved",
    ctStatus_suspended: "Suspended",
    ctStatus_archived: "Archived",
    createClub: "Create club",
    createTeam: "Create team",
    editClub: "Edit club",
    editTeam: "Edit team",
    managementBlocked: "Finish the pending operation before starting another one.",
    discordRequired: "Link Discord before creating or managing a club or team.",
    formCreate: value => `Create ${value}`,
    formEdit: value => `Edit ${value}`,
    displayName: "Name",
    shortName: "Short name",
    descriptionRu: "Description in Russian",
    descriptionEn: "Description in English",
    websiteUrl: "Website (HTTP or HTTPS)",
    teamAffiliation: "The team will be affiliated with your current club.",
    saveEntity: "Send for moderation",
    uploadLogo: "Upload logo",
    logoTitle: value => `Logo for ${value}`,
    logoRequirements: "PNG or JPEG, square, up to 1024×1024 and 200 KiB.",
    logoCurrent: "Current approved logo",
    logoNone: "No approved logo yet.",
    logoSelected: (width, height, size) => `${width}×${height} · ${size} KiB`,
    logoSubmit: "Send logo for moderation",
    logoQueued: "The logo is queued for secure processing.",
    logoModerationPending: "The logo was processed and is awaiting administrator approval.",
    logoInvalid: "Choose a valid square PNG or JPEG within 1024×1024 and 200 KiB.",
    logoTooLarge: "The image exceeds the 200 KiB limit.",
    logoNotSquare: "The logo must be square.",
    logoDimensionsTooLarge: "The logo must not exceed 1024×1024.",
    logoUploadFailed: "The logo could not be uploaded safely.",
    cancelEntity: "Cancel",
    loadingEntity: "Loading the approved profile…",
    invalidFields: "Check the name, field lengths and website address.",
    commandQueued: "The operation is queued. Its status will update in the account.",
    commandApplied: "The operation was accepted and sent for moderation.",
    membershipActions: "Membership requests and invitations",
    membershipRequest: "Membership request",
    membershipInvitation: "Invitation",
    membershipApplicant: "Applicant",
    membershipInvitee: "Invited driver",
    acceptMembership: "Accept",
    rejectMembership: "Reject",
    leaveMembership: "Leave",
    membershipExpires: value => `Expires ${value}`,
    confirmLeave: "Leave this membership?",
    confirmAccept: "Accept this membership action?",
    confirmReject: "Reject this membership action?",
    requestedMembership: value => `Request membership in ${value}`,
    sendMembershipRequest: "Send request",
    manageMembers: "Manage members",
    manageRoster: value => `Manage ${value} roster`,
    invitePilot: "Invite pilot",
    inviteSent: "Invitation sent",
    removeMember: "Remove",
    confirmRemove: value => `Remove ${value} from this roster?`,
    confirmInvite: value => `Invite ${value}?`,
    teamClubActions: "Team and club affiliation",
    teamClubRequest: "Affiliation request",
    teamClubInvitation: "Club invitation",
    affiliationExpires: value => `Expires ${value}`,
    requestAffiliation: value => `Request affiliation with ${value}`,
    inviteAffiliation: value => `Invite ${value} to your club`,
    detachAffiliation: value => `Detach ${value} from its club`,
    sendAffiliation: "Send affiliation action",
    detachTeam: "Detach and archive team",
    detachWarning: "Detaching archives the team. Its current public team profile and active team operation will stop.",
    confirmDetach: "Detach this team from the club and archive it?",
    commandRejected: "The operation was rejected.",
    actionAlreadyProcessed: "This invitation or request has already been processed.",
    membershipIncompatible: "This membership conflicts with your current club or team.",
    reauthRequired: "For security, sign in with Steam again and repeat the operation.",
    reauth: "Sign in again",
    nameTaken: "This club or team name is already reserved.",
    versionConflict: "The profile changed. Refresh the account before editing it again.",
    detailUnavailable: "The approved profile could not be loaded safely. Editing remains disabled.",
    overlayButton: "OBS widget",
    overlayTitle: "ASG broadcast widget",
    overlayHelp: "Add this personal URL to an OBS Browser Source. ELO and SR update automatically.",
    overlayLoading: "Loading widget settings…",
    overlayUnavailable: "The broadcast widget is temporarily unavailable.",
    overlayActive: "Active",
    overlayInactive: "Not enabled",
    overlayUrlLabel: "Personal OBS URL",
    overlayCopy: "Copy URL",
    overlayCopied: "URL copied.",
    overlayCopyFailed: "Select and copy the URL manually.",
    overlaySecret: "Keep this URL private: anyone with it can display your widget.",
    overlayOptions: "Widget elements",
    overlayShowAvatar: "Show Steam avatar",
    overlayShowNumber: "Show race number",
    overlaySave: "Save display settings",
    overlaySaved: "Widget settings updated.",
    overlayEnable: "Create personal widget URL",
    overlayRotate: "Replace URL",
    overlayRevoke: "Disable widget",
    overlayRotateConfirm: "Replace the URL? The previous OBS source will stop working.",
    overlayRevokeConfirm: "Disable the widget? The current OBS source will stop working.",
    overlayFailed: "The widget operation could not be completed. Try again.",
    numberSettings: "Race number settings",
    titleSettings: "Driver title",
    titleHelp: "Choose one of your earned titles. It will replace “Driver profile” in your public profile hero.",
    titleAutomatic: "Automatic — highest-priority earned title",
    titleNone: "Earn achievements with titles to unlock this setting.",
    titleSave: "Display selected title",
    titleSaved: "Driver title updated.",
    titleFailed: "The selected title is no longer available. Refresh achievements and try again.",
    numberHelp: "Choose a globally unique number from 1 to 999. A new assignment must be approved.",
    numberRetention: "Your number is released after 60 days without visiting an ASG game server. Checks run daily at 00:00 MSK. A bell notification warns you at least 3 days before release. Join a server to keep your number; signing into the website does not extend it.",
    numberExpires: value => `Without another server visit, your number will be released on ${value}.`,
    numberLabel: "New number (1–999)",
    submit: "Submit request",
    cancel: "Cancel request",
    release: "Release current number",
    releaseConfirm: "Release your current race number immediately?",
    submitted: "Request sent for moderation.",
    cancelled: "Request cancelled.",
    released: "Number released.",
    blocked: "Race-number management is unavailable while the driver is banned.",
    cooldown: value => `You can change the number after ${value}.`,
    taken: number => `Number #${number} is already assigned or reserved by another request. Choose a different number.`,
    numberInvalid: "Enter a whole number from 1 to 999.",
    numberOwn: "This number is already assigned to you.",
    numberPending: "You already have a pending number request. Cancel it before choosing another number.",
    numberCooldown: "You cannot change your number yet. Refresh the page to check when it becomes available.",
    numberSending: "Processing your request…",
    numberAwaitingMain: "Saved. Awaiting confirmation from Main.",
    failed: "The operation could not be completed. Try again.",
    navSpecial: "Special Event", navChampionship: "Championship", navRules: "Rules",
    navNews: "News", navRacing: "Racing", navLastRaces: "Last Races",
    navStats: "Stats", navCars: "Cars", navFunStats: "Fun Stats",
    navRating: "Rating", navBestLaps: "Best Laps", navSafety: "Safety Rating",
    navBans: "Ban List", navCommunity: "Community", navAbout: "About Server", navClubsTeams: "Clubs & Teams",
    footerText: "Statistics are generated from ACC Dedicated Server result files and published via GitHub Pages."
  },
  ru: {
    inviteSent: "\u041f\u0440\u0438\u0433\u043b\u0430\u0448\u0435\u043d\u0438\u0435 \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u043e",
    createClub: "Создать клуб",
    createTeam: "Создать команду",
    editClub: "Редактировать клуб",
    editTeam: "Редактировать команду",
    managementBlocked: "Завершите текущую операцию перед отправкой следующей.",
    discordRequired: "Привяжите Discord перед созданием или управлением клубом и командой.",
    formCreate: value => `Создать: ${value}`,
    formEdit: value => `Редактировать: ${value}`,
    displayName: "Название",
    shortName: "Короткое название",
    descriptionRu: "Описание на русском",
    descriptionEn: "Описание на английском",
    websiteUrl: "Сайт (HTTP или HTTPS)",
    teamAffiliation: "Команда будет привязана к вашему текущему клубу.",
    saveEntity: "Отправить на модерацию",
    uploadLogo: "Загрузить логотип",
    logoTitle: value => `Логотип: ${value}`,
    logoRequirements: "PNG или JPEG, квадрат, до 1024×1024 и 200 КиБ.",
    logoCurrent: "Текущий утверждённый логотип",
    logoNone: "Утверждённого логотипа пока нет.",
    logoSelected: (width, height, size) => `${width}×${height} · ${size} КиБ`,
    logoSubmit: "Отправить логотип на модерацию",
    logoQueued: "Логотип поставлен в очередь безопасной обработки.",
    logoModerationPending: "Логотип обработан и ожидает утверждения администратором.",
    logoInvalid: "Выберите корректный квадратный PNG или JPEG до 1024×1024 и 200 КиБ.",
    logoTooLarge: "Размер изображения превышает 200 КиБ.",
    logoNotSquare: "Логотип должен быть квадратным.",
    logoDimensionsTooLarge: "Размер логотипа не должен превышать 1024×1024.",
    logoUploadFailed: "Не удалось безопасно загрузить логотип.",
    cancelEntity: "Отмена",
    loadingEntity: "Загружаем подтверждённый профиль…",
    invalidFields: "Проверьте название, длину полей и адрес сайта.",
    commandQueued: "Операция поставлена в очередь. Статус обновится в кабинете.",
    commandApplied: "Операция принята и отправлена на модерацию.",
    membershipActions: "Заявки и приглашения",
    membershipRequest: "Заявка на вступление",
    membershipInvitation: "Приглашение",
    membershipApplicant: "Заявитель",
    membershipInvitee: "Приглашённый пилот",
    acceptMembership: "Принять",
    rejectMembership: "Отклонить",
    leaveMembership: "Покинуть",
    membershipExpires: value => `Действует до ${value}`,
    confirmLeave: "Покинуть это объединение?",
    confirmAccept: "Принять это приглашение или заявку?",
    confirmReject: "Отклонить это приглашение или заявку?",
    requestedMembership: value => `Заявка на вступление: ${value}`,
    sendMembershipRequest: "Отправить заявку",
    manageMembers: "Управлять составом",
    manageRoster: value => `Управление составом: ${value}`,
    invitePilot: "Пригласить пилота",
    removeMember: "Исключить",
    confirmRemove: value => `Исключить ${value} из состава?`,
    confirmInvite: value => `Пригласить ${value}?`,
    teamClubActions: "Связь команды и клуба",
    teamClubRequest: "Заявка на присоединение",
    teamClubInvitation: "Приглашение от клуба",
    affiliationExpires: value => `Действует до ${value}`,
    requestAffiliation: value => `Подать заявку в клуб ${value}`,
    inviteAffiliation: value => `Пригласить команду ${value} в ваш клуб`,
    detachAffiliation: value => `Отсоединить команду ${value} от клуба`,
    sendAffiliation: "Отправить действие",
    detachTeam: "Отсоединить и архивировать команду",
    detachWarning: "Отсоединение архивирует команду. Её публичный профиль и активная работа команды будут остановлены.",
    confirmDetach: "Отсоединить команду от клуба и архивировать её?",
    commandRejected: "Операция отклонена.",
    actionAlreadyProcessed: "Это приглашение или заявка уже обработаны.",
    membershipIncompatible: "Вступление конфликтует с текущим клубом или командой.",
    reauthRequired: "Для безопасности снова войдите через Steam и повторите операцию.",
    reauth: "Войти снова",
    nameTaken: "Название клуба или команды уже зарезервировано.",
    versionConflict: "Профиль изменился. Обновите кабинет перед повторным редактированием.",
    detailUnavailable: "Не удалось безопасно загрузить подтверждённый профиль. Редактирование отключено.",
    overlayButton: "Виджет для OBS",
    overlayTitle: "Виджет ASG для трансляции",
    overlayHelp: "Добавьте персональную ссылку как источник «Браузер» в OBS. ELO и SR обновляются автоматически.",
    overlayLoading: "Загружаем настройки виджета…",
    overlayUnavailable: "Виджет для трансляции временно недоступен.",
    overlayActive: "Активен",
    overlayInactive: "Не включён",
    overlayUrlLabel: "Персональная ссылка для OBS",
    overlayCopy: "Копировать ссылку",
    overlayCopied: "Ссылка скопирована.",
    overlayCopyFailed: "Выделите и скопируйте ссылку вручную.",
    overlaySecret: "Не публикуйте эту ссылку: любой, у кого она есть, сможет показать ваш виджет.",
    overlayOptions: "Элементы виджета",
    overlayShowAvatar: "Показывать аватар Steam",
    overlayShowNumber: "Показывать гоночный номер",
    overlaySave: "Сохранить отображение",
    overlaySaved: "Настройки виджета обновлены.",
    overlayEnable: "Создать персональную ссылку",
    overlayRotate: "Заменить ссылку",
    overlayRevoke: "Отключить виджет",
    overlayRotateConfirm: "Заменить ссылку? Старый источник в OBS перестанет работать.",
    overlayRevokeConfirm: "Отключить виджет? Текущий источник в OBS перестанет работать.",
    overlayFailed: "Не удалось выполнить операцию с виджетом. Попробуйте ещё раз.",
    clubsTeams: "Клубы и команды",
    clubsTeamsUnavailable: "Управление клубами и командами временно недоступно.",
    clubsTeamsStale: "Снимок состава недоступен или устарел. Изменения заблокированы до его обновления.",
    clubsTeamsEmpty: "Сейчас вы не состоите в клубе или команде.",
    clubsTeamsCatalog: "Открыть каталог клубов и команд",
    club: "Клуб",
    team: "Команда",
    pendingOperations: "Операций в ожидании",
    recentOperations: "Последние операции",
    pendingRevision: "Изменения ожидают проверки",
    ctStatus_pending: "Ожидает",
    ctStatus_leased: "Обрабатывается",
    ctStatus_applied: "Выполнено",
    ctStatus_rejected: "Отклонено",
    ctStatus_expired: "Истекло",
    ctStatus_dead_letter: "Требует внимания",
    ctStatus_approved: "Подтверждено",
    ctStatus_suspended: "Приостановлено",
    ctStatus_archived: "В архиве",
    eyebrow: "Личный кабинет гонщика",
    title: "Ваш профиль ASG Racing",
    loading: "Загружаем кабинет…",
    signedOut: "Войдите через Steam, чтобы открыть личный кабинет.",
    signIn: "Войти в личный кабинет",
    noProfile: "Профиль пилота ASG пока не найден.",
    number: "Гоночный номер",
    noNumber: "Номер не привязан",
    pending: number => `Заявка на номер #${number} ожидает модерации.`,
    profile: "Открыть профиль пилота",
    settings: "Настройки профиля",
    overview: "Обзор профиля",
    discord: "Discord",
    linked: "Привязан",
    notLinked: "Не привязан",
    numberSettings: "Настройки гоночного номера",
    titleSettings: "Звание пилота",
    titleHelp: "Выберите одно из полученных званий. Оно ярко отобразится в публичном профиле вместо надписи «Профиль пилота».",
    titleAutomatic: "Автоматически — самое приоритетное полученное звание",
    titleNone: "Получайте достижения со званиями, чтобы открыть этот выбор.",
    titleSave: "Показывать выбранное звание",
    titleSaved: "Звание пилота обновлено.",
    titleFailed: "Выбранное звание больше недоступно. Обновите достижения и попробуйте снова.",
    numberHelp: "Выберите глобально уникальный номер от 1 до 999. Новое назначение подтверждается вручную.",
    numberRetention: "Номер освобождается после 60 дней без захода на игровой сервер ASG. Проверка — ежедневно в 00:00 МСК. Минимум за 3 дня до отвязки придёт уведомление в колокольчик. Зайдите на сервер, чтобы сохранить номер; вход на сайт срок не продлевает.",
    numberExpires: value => `Если не зайти на сервер, номер освободится ${value}.`,
    numberLabel: "Новый номер (1–999)",
    submit: "Отправить заявку",
    cancel: "Отменить заявку",
    release: "Освободить текущий номер",
    releaseConfirm: "Сразу освободить текущий гоночный номер?",
    submitted: "Заявка отправлена на модерацию.",
    cancelled: "Заявка отменена.",
    released: "Номер освобождён.",
    blocked: "Управление номером недоступно во время бана.",
    cooldown: value => `Изменить номер можно после ${value}.`,
    taken: number => `Номер #${number} уже занят или зарезервирован другой заявкой. Выберите другой номер.`,
    numberInvalid: "Введите целое число от 1 до 999.",
    numberOwn: "Этот номер уже закреплён за вами.",
    numberPending: "У вас уже есть заявка на номер. Отмените её, чтобы выбрать другой номер.",
    numberCooldown: "Изменить номер пока нельзя. Обновите страницу, чтобы проверить дату следующего изменения.",
    numberSending: "Выполняем запрос…",
    numberAwaitingMain: "Запрос сохранён. Ожидается подтверждение Main.",
    failed: "Не удалось выполнить операцию. Попробуйте ещё раз.",
    navSpecial: "Спецсобытие", navChampionship: "Чемпионат", navRules: "Правила",
    navNews: "Новости", navRacing: "Гонки", navLastRaces: "Последние гонки",
    navStats: "Статистика", navCars: "Машины", navFunStats: "Забавная статистика",
    navRating: "Рейтинг", navBestLaps: "Лучшие круги", navSafety: "Рейтинг безопасности",
    navBans: "Список банов", navCommunity: "Сообщество", navAbout: "О сервере", navClubsTeams: "Клубы и команды",
    footerText: "Статистика формируется из файлов результатов ACC Dedicated Server и публикуется через GitHub Pages."
  }
};

Object.assign(COPY.ru, {
  ctWorkspaceHint: 'Профиль, логотип, участники и заявки — всё управление вашим сообществом здесь.',
  ctCreateHint: 'Клуб объединяет пилотов и команды. Команда — гоночный состав до четырёх пилотов.',
  ctNoClub: 'Вы пока не состоите в клубе', ctNoTeam: 'Вы пока не состоите в команде',
  ctCreateClubHint: 'Создайте свой клуб и станьте его главой или выберите клуб в каталоге.',
  ctCreateTeamHint: 'Соберите команду и станьте капитаном. В клубе команда создаётся внутри вашего клуба.',
  ctStepProfile: '1. Профиль', ctStepReview: '2. Проверка', ctStepManage: '3. Логотип и состав',
  ctFormHint: 'Название и описание появятся в каталоге после одобрения. Вы станете главой клуба или капитаном команды.',
  ctEditHint: 'Одобренный профиль остаётся виден, пока администратор проверяет изменения.',
  ctPreview: 'Так будет выглядеть карточка', ctPreviewEmpty: 'Название сообщества',
  ctFormTips: 'Название — от 2 до 80 символов. Короткий тег — до 24. Сайт указывается с https://. Логотип можно добавить после одобрения.',
  ctReviewHint: 'Изменения на проверке. После решения администратора здесь появится результат.',
  ctReadyHint: 'Данные подтверждены. Вы можете менять профиль, логотип и управлять составом.',
  ctMemberHint: 'Вы участник. Профилем и составом управляет глава клуба или капитан команды.',
  ctSuspendedHint: 'Работа сообщества приостановлена. Для возобновления обратитесь к администратору.',
  ctProfileSubmitted: 'Профиль отправлен на проверку. Решение администратора появится в карточке сообщества.',
  ctCreateClubBlocked: 'Для нового клуба сначала завершите участие в независимой команде. Капитану потребуется помощь администратора с передачей руководства.',
  ctSectionTitle: 'Клуб и команда', ctSectionHint: 'Можно состоять в одном клубе и одной команде. Ваши гонки приносят им очки со следующей гонки после вступления.',
  ctCatalog: 'Каталог клубов и команд', ctFindClub: 'Найти клуб', ctFindTeam: 'Найти команду',
  ctEmptyClubHint: 'Вступите в клуб из каталога или создайте свой — тогда вы станете его руководителем.',
  ctEmptyTeamHint: 'Команда — до 4 пилотов. Можно вступить в команду или создать свою и стать капитаном.',
  ctYouAre: role => `Вы — ${role}`, ctRoleLower_head: 'руководитель', ctRoleLower_captain: 'капитан', ctRoleLower_member: 'участник',
  ctPointsHint_club: 'Ваши гонки приносят очки клубу.', ctPointsHint_team: 'Ваши гонки приносят очки команде.',
  ctNewRequests: n => `Новых заявок: ${n}`, ctNoNewRequests: 'Новых заявок нет.',
  ctManage: 'Управление', ctPage: 'Страница', ctLeave_club: 'Выйти из клуба', ctLeave_team: 'Выйти из команды',
  ctOnReview: 'На проверке у администрации', ctOnReviewHint: 'Появится в каталоге после проверки. Обычно — в течение суток.',
  ctRejected: 'Отклонено администрацией', ctFix: 'Исправить и отправить снова',
  ctMine: 'Мои заявки и приглашения', ctMineEmpty: 'Заявок нет. Здесь будет каждая ваша заявка и приглашение для вас.',
  ctMyRequest: 'Заявка', ctInviteForYou: 'Приглашение для вас', ctWaitsLeader: until => `Ждёт решения руководителя · до ${until}`,
  ctWaitsYou: until => `Ответьте до ${until}`, ctWaitsPilot: until => `Ждёт ответа пилота · до ${until}`,
  ctJoinTitle: name => `Вступление в «${name}»`,
  ctJoinRules: ['Заявку рассматривает руководитель. Заявка действует 7 дней, потом закрывается сама.', 'После одобрения ваши очки идут ему со следующей гонки. Прошлые гонки не переносятся.', 'Можно состоять в одном клубе и одной команде. Заявки можно подать в несколько — вы вступите туда, где одобрят первым.', 'Ответ придёт в кабинет и уведомления.'],
  ctJoinSend: 'Отправить заявку', ctJoinBlocked_club: 'Вы уже состоите в клубе. Чтобы перейти, сначала выйдите из него.', ctJoinBlocked_team: 'Вы уже состоите в команде. Чтобы перейти, сначала выйдите из неё.',
  ctProfilePending: 'Изменения на проверке у администрации',
  ctConfirmLeave_club: 'Выйти из клуба? С этого момента ваши гонки не приносят ему очков. Уже набранные очки остаются у клуба. Вернуться можно по новой заявке.',
  ctConfirmLeave_team: 'Выйти из команды? С этого момента ваши гонки не приносят ей очков. Уже набранные очки остаются у команды.',
  ctConfirmReject: name => `Отклонить заявку ${name}? Пилот увидит, что заявка отклонена, и сможет подать новую позже.`,
  ctPendingBadge: 'Ожидает', ctSyncSent: 'Отправлено', ctSyncAccepted: 'Принято сервером ASG', ctSyncSaved: 'Сохранено',
  ctSyncLater: 'Принято. Изменение применится в течение минуты.',
  ctSyncTitle_request: 'Заявка отправлена', ctSyncTitle_resolve: 'Решение по заявке', ctSyncTitle_leave: 'Выход', ctSyncTitle_remove: 'Исключение из состава',
  ctSyncTitle_invite: 'Приглашение', ctSyncTitle_create: 'Отправлено на проверку', ctSyncTitle_revise: 'Изменения отправлены', ctSyncTitle_affiliation: 'Привязка команды',
});
Object.assign(COPY.en, {
  ctWorkspaceHint: 'Manage your community profile, logo, members and requests here.',
  ctCreateHint: 'Clubs bring drivers and teams together. A team is a racing roster of up to four drivers.',
  ctNoClub: 'You are not in a club yet', ctNoTeam: 'You are not in a team yet',
  ctCreateClubHint: 'Create a club as its head, or find a club in the catalog.',
  ctCreateTeamHint: 'Create a team as its captain. If you belong to a club, the team joins that club.',
  ctStepProfile: '1. Profile', ctStepReview: '2. Review', ctStepManage: '3. Logo & roster',
  ctFormHint: 'Your name and description appear in the catalog after approval. You become the club head or team captain.',
  ctEditHint: 'The approved profile remains visible while an administrator reviews changes.',
  ctPreview: 'Card preview', ctPreviewEmpty: 'Community name',
  ctFormTips: 'Name: 2–80 characters. Short tag: up to 24. Use https:// for your website. Add a logo after approval.',
  ctReviewHint: 'Changes are under review. The administrator’s decision will appear here.',
  ctReadyHint: 'Profile approved. You can edit the profile, logo and roster.',
  ctMemberHint: 'You are a member. The club head or team captain manages the profile and roster.',
  ctSuspendedHint: 'This community is suspended. Contact an administrator to resume it.',
  ctProfileSubmitted: 'Profile submitted for review. The administrator’s decision will appear on the community card.',
  ctCreateClubBlocked: 'Leave your independent team before creating a club. Captains need an administrator to transfer leadership first.',
  ctSectionTitle: 'Club & team', ctSectionHint: 'You can belong to one club and one team. Your races score points for them from the next race after joining.',
  ctCatalog: 'Clubs & teams catalog', ctFindClub: 'Find a club', ctFindTeam: 'Find a team',
  ctEmptyClubHint: 'Join a club from the catalog or create your own and lead it.',
  ctEmptyTeamHint: 'A team has up to 4 drivers. Join a team or create one as its captain.',
  ctYouAre: role => `You are the ${role}`, ctRoleLower_head: 'head', ctRoleLower_captain: 'captain', ctRoleLower_member: 'member',
  ctPointsHint_club: 'Your races score points for the club.', ctPointsHint_team: 'Your races score points for the team.',
  ctNewRequests: n => `New requests: ${n}`, ctNoNewRequests: 'No new requests.',
  ctManage: 'Manage', ctPage: 'Page', ctLeave_club: 'Leave club', ctLeave_team: 'Leave team',
  ctOnReview: 'Under administrator review', ctOnReviewHint: 'It appears in the catalog after review, usually within a day.',
  ctRejected: 'Rejected by administrators', ctFix: 'Fix and resubmit',
  ctMine: 'My requests & invitations', ctMineEmpty: 'Nothing here yet. Your requests and invitations for you appear here.',
  ctMyRequest: 'Request', ctInviteForYou: 'Invitation for you', ctWaitsLeader: until => `Awaiting the leader · until ${until}`,
  ctWaitsYou: until => `Reply by ${until}`, ctWaitsPilot: until => `Awaiting the driver · until ${until}`,
  ctJoinTitle: name => `Join “${name}”`,
  ctJoinRules: ['The leader reviews the request. It is valid for 7 days and then closes by itself.', 'After approval your points go to it from the next race. Past races do not move.', 'You can belong to one club and one team. You may request several — you join the first that approves.', 'The answer appears in your account and notifications.'],
  ctJoinSend: 'Send request', ctJoinBlocked_club: 'You already belong to a club. Leave it first to switch.', ctJoinBlocked_team: 'You already belong to a team. Leave it first to switch.',
  ctProfilePending: 'Changes are under administrator review',
  ctConfirmLeave_club: 'Leave the club? Your races stop scoring for it from now on; points already earned stay with the club. You can return by a new request.',
  ctConfirmLeave_team: 'Leave the team? Your races stop scoring for it from now on; points already earned stay with the team.',
  ctConfirmReject: name => `Reject the request from ${name}? The driver sees it was rejected and may request again later.`,
  ctPendingBadge: 'Pending', ctSyncSent: 'Sent', ctSyncAccepted: 'Accepted by ASG server', ctSyncSaved: 'Saved',
  ctSyncLater: 'Accepted. The change applies within a minute.',
  ctSyncTitle_request: 'Request sent', ctSyncTitle_resolve: 'Decision', ctSyncTitle_leave: 'Leaving', ctSyncTitle_remove: 'Roster change',
  ctSyncTitle_invite: 'Invitation', ctSyncTitle_create: 'Sent for review', ctSyncTitle_revise: 'Changes sent', ctSyncTitle_affiliation: 'Team affiliation',
});
Object.assign(COPY.ru, MANAGE_COPY.ru);
Object.assign(COPY.en, MANAGE_COPY.en);

function language() {
  return resolvePageLocale({ documentRef: document, windowRef: window }).language;
}

function t(key, ...values) {
  const entry = COPY[language()][key] ?? COPY.en[key] ?? key;
  return typeof entry === "function" ? entry(...values) : entry;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function accountLoginUrl() {
  const returnPath = `${location.pathname}${location.search}`;
  return `${AUTH_BASE_URL}/v1/auth/steam/start?return_path=${encodeURIComponent(returnPath)}`;
}

let flashMessage = { text: "", kind: "" };
let clubsTeamsFlash = { text: "", kind: "" };
const pendingMembershipResolutionIds = new Set();
let latestAccountAuth = null;
let controller = null;
let accountPresentation = null;
let confirmAccountAction = message => globalThis.confirm(message);
let forceAccountRender = false;

function hasActiveAccountWorkspace() {
  if (document.querySelector("[data-account-workspace]")) return true;
  const overlayPanel = document.getElementById("driver-overlay-manager");
  if (overlayPanel && !overlayPanel.hidden) return true;
  const raceNumberInput = document.getElementById("race-number-input");
  if (document.querySelector('.race-number-picker')?.contains(document.activeElement)) return true;
  const titleSelect = document.getElementById("driver-title-select");
  return Boolean(
    (raceNumberInput
      && (document.activeElement === raceNumberInput || raceNumberInput.value.trim() !== ""))
    || (titleSelect && document.activeElement === titleSelect)
  );
}

function handleAccountAuthChange(auth) {
  latestAccountAuth = auth;
  if (auth?.authenticated && !forceAccountRender && hasActiveAccountWorkspace()) return;
  forceAccountRender = false;
  render(auth);
}

function refreshAccountState() {
  forceAccountRender = true;
  return controller?.refresh({ showLoading: false });
}

function closeAccountWorkspace(fallbackAuth) {
  forceAccountRender = false;
  render(latestAccountAuth || fallbackAuth);
}

function setMessage(text = "", kind = "", target = "account-message") {
  flashMessage = { text, kind, target };
  const element = document.getElementById(target);
  if (!element) return;
  element.textContent = text;
  element.dataset.kind = kind;
}

function numberBadge(preferences) {
  const number = preferences?.raceNumber;
  return `<span class="account-number${number ? "" : " account-number--empty"}">${number ? `#${number}` : t("noNumber")}</span>`;
}

function formatAccountDate(value) {
  if (!value) return "";
  return formatMoscowDateTime(value, language() === "ru" ? "ru-RU" : "en-GB", {
    year: undefined, day: "2-digit", month: "short"
  });
}

function membershipRequestFromLocation() {
  const params = new URLSearchParams(location.search);
  const targetType = params.get("membership_type");
  const targetPublicId = String(params.get("membership_target") || "").trim();
  const targetName = String(params.get("membership_name") || "").normalize("NFKC").trim();
  if (!["club", "team"].includes(targetType)
    || targetPublicId.length > 160
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(targetPublicId)
    || !targetName || targetName.length > 200) return null;
  return { targetType, targetPublicId, targetName };
}

function affiliationTargetFromLocation() {
  const params = new URLSearchParams(location.search);
  const action = params.get("affiliation_action");
  const targetPublicId = String(params.get("affiliation_target") || "").trim();
  const targetName = String(params.get("affiliation_name") || "").normalize("NFKC").trim();
  if (!["request", "invite", "detach"].includes(action)
    || targetPublicId.length > 160
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(targetPublicId)
    || !targetName || targetName.length > 200) return null;
  return { action, targetPublicId, targetName };
}

function entityHref(type, slug) {
  return type === "club"
    ? `/clubs/?slug=${encodeURIComponent(slug)}`
    : `/teams/detail/?slug=${encodeURIComponent(slug)}`;
}

function leaderRole(type) {
  return type === "club" ? "head" : "captain";
}

// Manager-side actions for one entity: pilot requests and team/club affiliation requests to answer.
function managerActions(state, entity) {
  const membership = state.membershipActions.filter(action => action.resolutionRole === "manager"
    && action.targetType === entity.type && action.targetPublicId === entity.publicId);
  const affiliation = state.teamClubActions.filter(action => action.resolutionRole === "manager"
    && (entity.type === "club" ? action.clubPublicId === entity.publicId : action.teamPublicId === entity.publicId));
  return { membership, affiliation, count: membership.length + affiliation.length };
}

/**
 * One card per kind (club, team): state and a single main action.
 * The link keeps .account-membership-link so the V2 shell can add the published logo.
 */
function renderMembershipEntity(entity, state, flags) {
  const kind = t(entity.type);
  const leader = entity.role === leaderRole(entity.type);
  const link = `<a class="account-membership-link" href="${entityHref(entity.type, entity.slug)}">
        <span class="account-membership-kind">${kind}</span>
        <strong>${escapeHtml(entity.displayName)}</strong>
        <span>${escapeHtml(t("ctYouAre", t(`ctRoleLower_${entity.role}`)))}</span>
      </a>`;
  if (entity.status === "pending" || entity.status === "rejected") {
    const rejected = entity.status === "rejected";
    return `<article class="account-membership" data-ct-card="${entity.type}">${link}
      <span class="status-badge ${rejected ? "status-rejected" : "status-pending"}">${t(rejected ? "ctRejected" : "ctOnReview")}</span>
      <p class="account-membership-hint">${escapeHtml(rejected ? (entity.revisionRejectionReason || t("ctStatus_rejected")) : t("ctOnReviewHint"))}</p>
      ${leader && rejected ? `<div class="account-membership-action-buttons"><button class="account-action account-action--primary" type="button" data-ct-mode="revise" data-ct-type="${entity.type}"${flags.canEdit ? "" : " disabled"}>${t("ctFix")}</button></div>` : ""}
    </article>`;
  }
  if (entity.status === "suspended" || entity.status === "archived") {
    return `<article class="account-membership" data-ct-card="${entity.type}">${link}
      <span class="status-badge status-rejected">${t(`ctStatus_${entity.status}`)}</span>
      <p class="account-membership-hint">${t("ctSuspendedHint")}</p></article>`;
  }
  const requests = leader ? managerActions(state, entity).count : 0;
  return `<article class="account-membership" data-ct-card="${entity.type}">${link}
      ${leader
        ? `<p class="account-membership-hint">${requests ? `<span class="status-badge status-pending">${t("ctNewRequests", requests)}</span>` : t("ctNoNewRequests")}</p>`
        : `<p class="account-membership-hint">${t(`ctPointsHint_${entity.type}`)}</p>`}
      ${entity.pendingRevision ? `<p class="account-membership-hint"><span class="status-badge status-pending">${t("ctProfilePending")}</span></p>` : ""}
      <div class="account-membership-action-buttons">
        ${leader && flags.canManage ? `<button class="account-action account-action--primary" type="button" data-ct-manage="${entity.type}">${t("ctManage")}</button>` : ""}
        <a class="account-action" href="${entityHref(entity.type, entity.slug)}">${t("ctPage")}</a>
        ${flags.canLeave ? `<button class="account-action account-action--danger" type="button" data-ct-leave="${entity.type}">${t(`ctLeave_${entity.type}`)}</button>` : ""}
      </div>
    </article>`;
}

function renderEmptyEntity(type, state, mutationReady) {
  const blocked = type === "club" && Boolean(state.team);
  return `<article class="account-membership account-membership--empty" data-ct-card="${type}">
    <span class="account-membership-kind">${t(type)}</span>
    <strong>${t(type === "club" ? "ctNoClub" : "ctNoTeam")}</strong>
    <p class="account-membership-hint">${t(blocked ? "ctCreateClubBlocked" : type === "club" ? "ctEmptyClubHint" : "ctEmptyTeamHint")}</p>
    <div class="account-membership-action-buttons">
      <a class="account-action account-action--primary" href="/teams/${type === "team" ? "?type=teams" : ""}">${t(type === "club" ? "ctFindClub" : "ctFindTeam")}</a>
      ${mutationReady && !blocked ? `<button class="account-action" type="button" data-ct-mode="create" data-ct-type="${type}">${t(type === "club" ? "createClub" : "createTeam")}</button>` : ""}
    </div>
  </article>`;
}

// The driver's own side: requests they sent and invitations addressed to them.
function renderMyActions(state, mutationReady, myPublicId) {
  const visibleActionIds = new Set(state.membershipActions.map(action => membershipActionKey(action)));
  for (const actionId of pendingMembershipResolutionIds) {
    if (!visibleActionIds.has(actionId)) pendingMembershipResolutionIds.delete(actionId);
  }
  const mine = state.membershipActions
    .map((action, index) => ({ action, index }))
    .filter(({ action }) => action.resolutionRole === "subject"
      || (action.resolutionRole === "observer" && action.subjectPublicId === myPublicId));
  const rows = mine.map(({ action, index }) => {
    const invitation = action.actionType === "invitation";
    const resolving = pendingMembershipResolutionIds.has(membershipActionKey(action));
    const answer = invitation && action.resolutionRole === "subject" && mutationReady;
    return `<li class="account-membership-action">
      <div><span>${t(invitation ? "ctInviteForYou" : "ctMyRequest")} · ${t(action.targetType)}</span>
        <a href="${entityHref(action.targetType, action.targetSlug)}">${escapeHtml(action.targetDisplayName)}</a>
        <time>${escapeHtml(t(invitation ? "ctWaitsYou" : "ctWaitsLeader", formatAccountDate(action.expiresAt)))}</time></div>
      ${answer ? `<div class="account-membership-action-buttons">
        <button class="account-action account-action--primary" type="button" data-ct-resolve="accepted" data-ct-action-index="${index}"${resolving ? " disabled" : ""}>${t("acceptMembership")}</button>
        <button class="account-action" type="button" data-ct-resolve="rejected" data-ct-action-index="${index}"${resolving ? " disabled" : ""}>${t("rejectMembership")}</button>
      </div>` : `<span class="status-badge status-pending">${t("ctPendingBadge")}</span>`}
    </li>`;
  });
  return `<div class="account-my-actions">
    <h3>${t("ctMine")}</h3>
    ${rows.length ? `<ul class="account-my-action-list">${rows.join("")}</ul>` : `<p class="account-muted">${t("ctMineEmpty")}</p>`}
  </div>`;
}

function membershipActionKey(action) {
  return membershipActionId(action) || "";
}

// Join confirmation opened from the catalog or a club page (?membership_type=...).
function renderJoinRequest(requested, state, mutationReady) {
  const already = state[requested.targetType] && state[requested.targetType].status === "approved";
  return `<div class="account-membership-request account-join-request" role="region" aria-label="${escapeHtml(t("ctJoinTitle", requested.targetName))}">
    <span class="account-membership-kind">${t(requested.targetType)}</span>
    <strong>${escapeHtml(t("ctJoinTitle", requested.targetName))}</strong>
    ${already
      ? `<p class="account-membership-hint">${t(`ctJoinBlocked_${requested.targetType}`)}</p>`
      : `<ul class="account-join-rules">${t("ctJoinRules").map(rule => `<li>${escapeHtml(rule)}</li>`).join("")}</ul>`}
    <div class="account-membership-action-buttons">
      ${!already && mutationReady ? `<button class="account-action account-action--primary" type="button" data-ct-request-membership>${t("ctJoinSend")}</button>` : ""}
      <button class="account-action" type="button" data-ct-request-cancel>${t("cancelEntity")}</button>
    </div>
  </div>`;
}

// Leader panel: tabs over the entity the driver leads. Roster-based tabs load the public detail.
let clubsManage = null;

// What the leader panel module needs from the account page.
const manageContext = {
  t,
  escapeHtml,
  formatAccountDate,
  entityHref,
  leaderRole,
  managerActions,
  membershipActionKey,
  pendingResolutions: pendingMembershipResolutionIds,
  confirm: message => confirmAccountAction(message),
  submit: submitMembershipCommand,
  fail(auth, error) {
    clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
    closeAccountWorkspace(auth);
  },
  flash(text, kind) {
    clubsTeamsFlash = { text, kind };
  },
  loadDetail: loadApprovedEntityDetail,
  dataBaseUrl: topDataBaseUrl,
  mutation,
  refresh: refreshAccountState
};

function renderTeamClubActions(actions, mutationReady) {
  // Affiliation actions for a leader are answered in the management panel; others only observe.
  const observed = actions.filter(action => action.resolutionRole !== "manager");
  if (!observed.length) return "";
  return `<div class="account-membership-actions account-team-club-actions">
    <h3>${t("teamClubActions")}</h3>
    ${observed.map(action => `<article class="account-membership-action">
      <div><span>${t(action.actionType === "request" ? "teamClubRequest" : "teamClubInvitation")}</span>
        <strong><a href="${entityHref("team", action.teamSlug)}">${escapeHtml(action.teamDisplayName)}</a>
          ↔ <a href="${entityHref("club", action.clubSlug)}">${escapeHtml(action.clubDisplayName)}</a></strong>
        <time>${escapeHtml(t("affiliationExpires", formatAccountDate(action.expiresAt)))}</time></div>
    </article>`).join("")}
  </div>`;
}

function renderClubsTeams(auth) {
  const state = auth.clubsTeams;
  if (!state?.enabled) {
    return `<section class="account-clubs-teams"><h2>${t("ctSectionTitle")}</h2><p class="account-muted">${t("clubsTeamsUnavailable")}</p></section>`;
  }
  const stale = !state.snapshot.available || state.snapshot.stale;
  const operations = [...state.notifications, ...state.assetNotifications]
    .sort((left, right) => String(right.createdAt || "").localeCompare(String(left.createdAt || "")))
    .slice(0, 5);
  const pending = state.pendingCommands + state.pendingAssets;
  const mutationReady = !stale && state.integrityValid && auth.discord?.linked && pending === 0 && Boolean(auth.csrfToken);
  const managementReady = !stale && state.integrityValid && auth.discord?.linked && Boolean(auth.csrfToken);
  const requestedMembership = membershipRequestFromLocation();
  const affiliationTarget = affiliationTargetFromLocation();
  const affiliationPending = affiliationTarget && state.teamClubActions.some(action => (
    action.teamPublicId === affiliationTarget.targetPublicId
    || action.clubPublicId === affiliationTarget.targetPublicId
  ));
  const affiliationEligible = affiliationTarget && !affiliationPending && (
    (affiliationTarget.action === "request" && state.team?.role === "captain")
    || (affiliationTarget.action === "invite" && state.club?.role === "head")
    || (affiliationTarget.action === "detach" && (
      state.club?.role === "head"
      || (state.team?.role === "captain" && state.team.publicId === affiliationTarget.targetPublicId)
    ))
  );
  const affiliationReady = mutationReady && affiliationEligible;
  const flagsFor = entity => entity ? {
    canEdit: mutationReady && entity.role === leaderRole(entity.type) && ["approved", "rejected"].includes(entity.status) && !entity.pendingRevision,
    canManage: managementReady && entity.role === leaderRole(entity.type) && entity.status === "approved",
    canLeave: mutationReady && entity.role === "member" && entity.status === "approved"
  } : null;
  const managed = clubsManage && state[clubsManage.type]
    && state[clubsManage.type].role === leaderRole(clubsManage.type) && state[clubsManage.type].status === "approved" && managementReady
    ? state[clubsManage.type] : null;
  if (!managed) clubsManage = null;
  const card = type => state[type] ? renderMembershipEntity(state[type], state, flagsFor(state[type])) : renderEmptyEntity(type, state, mutationReady);
  return `
    <section class="account-clubs-teams">
      <div class="account-section-heading">
        <h2>${t("ctSectionTitle")}</h2>
        ${pending ? `<span class="account-operation-count">${t("pendingOperations")}: ${pending}</span>` : ""}
        <a class="account-action" href="/teams/">${t("ctCatalog")}</a>
      </div>
      <p class="account-muted">${t("ctSectionHint")}</p>
      ${clubsTeamsFlash.text ? `<p class="account-command-summary" data-kind="${escapeHtml(clubsTeamsFlash.kind)}" role="status">${escapeHtml(clubsTeamsFlash.text)}</p>` : ""}
      ${stale ? `<p class="account-snapshot-warning" role="status">${t("clubsTeamsStale")}</p>` : ""}
      ${!auth.discord?.linked ? `<p class="account-snapshot-warning">${t("discordRequired")}</p>` : ""}
      ${requestedMembership ? renderJoinRequest(requestedMembership, state, mutationReady) : ""}
      <div class="account-memberships">${card("club")}${card("team")}</div>
      ${managed ? renderManagePanel(manageContext, state, managed, clubsManage.tab || "requests") : ""}
      ${renderMyActions(state, mutationReady, auth.driver?.publicId || "")}
      ${renderTeamClubActions(state.teamClubActions, mutationReady)}
      ${affiliationTarget ? `<div class="account-membership-request account-affiliation-request">
        <div><strong>${escapeHtml(t(
          affiliationTarget.action === "request" ? "requestAffiliation" : affiliationTarget.action === "invite" ? "inviteAffiliation" : "detachAffiliation",
          affiliationTarget.targetName
        ))}</strong>
        ${affiliationTarget.action === "detach" ? `<p class="account-snapshot-warning">${t("detachWarning")}</p>` : ""}</div>
        ${affiliationReady ? `<button class="account-action ${affiliationTarget.action === "detach" ? "account-action--danger" : "account-action--primary"}" type="button" data-ct-affiliation-action>${t(affiliationTarget.action === "detach" ? "detachTeam" : "sendAffiliation")}</button>` : ""}
      </div>` : ""}
      ${operations.length ? `
        <div class="account-operation-list">
          <h3>${t("recentOperations")}</h3>
          ${operations.map(operation => `<div class="account-operation"><span>${t(`ctStatus_${operation.status}`)}</span><time>${escapeHtml(formatAccountDate(operation.createdAt))}</time></div>`).join("")}
        </div>` : ""}
      ${pending ? `<p class="account-muted">${t("managementBlocked")}</p>` : ""}
    </section>`;
}

function clubsTeamsDataBaseUrl() {
  const fallback = document.querySelector('meta[name="clubs-teams-data-base"]')?.content
    || "https://data.asgracing.ru/public-cache-clubs-teams";
  return resolveRuntimeOverride({
    hostname: location.hostname,
    searchParams: new URLSearchParams(location.search),
    key: "clubsTeamsDataBase",
    fallback
  });
}

function topDataBaseUrl() {
  return resolveRuntimeOverride({
    hostname: location.hostname,
    searchParams: new URLSearchParams(location.search),
    key: "topDataBase",
    fallback: "https://data.asgracing.ru/top-data"
  });
}

async function loadApprovedEntityDetail(entity) {
  return (await loadApprovedEntityProfile(entity)).detail;
}

export async function loadApprovedEntityProfile(entity) {
  const client = createHttpClient({ fetchImpl: globalThis.fetch, defaultTimeoutMs: 8000 });
  const result = await loadEntityDetail({
    client,
    dataBaseUrl: clubsTeamsDataBaseUrl(),
    entityType: entity.type,
    slug: entity.slug
  });
  if (result.detail.public_id !== entity.publicId) throw new ClubsTeamsCommandError("detail_identity_mismatch");
  return result;
}

async function loadApprovedEntityFields(entity) {
  if (entity.editableFields) return entity.editableFields;
  const detail = await loadApprovedEntityDetail(entity);
  return {
    displayName: detail.display_name,
    shortName: detail.short_name || "",
    descriptionRu: detail.description_ru || "",
    descriptionEn: detail.description_en || "",
    websiteUrl: detail.website_url || ""
  };
}

function entityFormMarkup({ mode, entityType, fields, hasClub }) {
  const entityLabel = t(entityType);
  const title = t(mode === "create" ? "formCreate" : "formEdit", entityLabel);
  return `
    <div class="account-entity-form-shell">
      <h2>${escapeHtml(title)}</h2>
      <ol class="account-community-steps"><li aria-current="step">${t('ctStepProfile')}</li><li>${t('ctStepReview')}</li><li>${t('ctStepManage')}</li></ol>
      <p class="account-muted">${t(mode==='create'?'ctFormHint':'ctEditHint')}</p>
      ${mode === "create" && entityType === "team" && hasClub ? `<p class="account-muted">${t("teamAffiliation")}</p>` : ""}
      <div class="account-community-editor"><form class="account-entity-form" id="account-entity-form" novalidate>
        <label>${t("displayName")}<input name="displayName" required minlength="2" maxlength="80" value="${escapeHtml(fields.displayName || "")}"></label>
        <label>${t("shortName")}<input name="shortName" maxlength="24" value="${escapeHtml(fields.shortName || "")}"></label>
        <label>${t("descriptionRu")}<textarea name="descriptionRu" maxlength="4000" rows="5">${escapeHtml(fields.descriptionRu || "")}</textarea></label>
        <label>${t("descriptionEn")}<textarea name="descriptionEn" maxlength="4000" rows="5">${escapeHtml(fields.descriptionEn || "")}</textarea></label>
        <label>${t("websiteUrl")}<input name="websiteUrl" type="url" maxlength="300" value="${escapeHtml(fields.websiteUrl || "")}"></label>
        <div class="account-form-actions">
          <button class="account-action account-action--primary" type="submit">${t("saveEntity")}</button>
          <button class="account-action" type="button" data-ct-cancel>${t("cancelEntity")}</button>
        </div>
        <p class="account-command-message" role="status" aria-live="polite"></p>
        <a class="account-action account-command-reauth" href="${accountLoginUrl()}" hidden>${t("reauth")}</a>
      </form><details class="account-community-preview" open><summary>${t('ctPreview')}</summary><div class="account-community-emblem" aria-hidden="true">${entityType==='club'?'C':'T'}</div><small>${escapeHtml(entityLabel)}</small><strong data-community-preview-name>${escapeHtml(fields.displayName||t('ctPreviewEmpty'))}</strong><b data-community-preview-tag>${escapeHtml(fields.shortName||'')}</b><p data-community-preview-description>${escapeHtml((language()==='ru'?fields.descriptionRu:fields.descriptionEn)||'')}</p><span class="account-community-review-badge">${t('pendingRevision')}</span><p class="account-muted">${t('ctFormTips')}</p></details></div>
    </div>`;
}

function commandErrorText(code) {
  if (code === "recent_auth_required") return t("reauthRequired");
  if (code === "name_taken") return t("nameTaken");
  if (code === "version_conflict") return t("versionConflict");
  if (code === "action_not_pending") return t("actionAlreadyProcessed");
  if (code === "incompatible_membership") return t("membershipIncompatible");
  if (["invalid_fields", "invalid_website", "invalid_field", "invalid_name"].includes(code)) return t("invalidFields");
  return t("commandRejected");
}

async function readClubsTeamsCommand(commandId) {
  const response = await fetch(`${AUTH_BASE_URL}/v1/clubs-teams/commands/${encodeURIComponent(commandId)}`, {
    method: "GET", credentials: "include", cache: "no-store", headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new ClubsTeamsCommandError(`http_${response.status}`);
  return normalizeCommandResponse(await response.json());
}

// Shows the three delivery stages while the command travels to Main and back (1-3 s normally).
async function pollClubsTeamsCommand(commandId, kind = "request") {
  const status = createDeliveryStatus(document, {
    title: t(`ctSyncTitle_${kind}`),
    labels: [t("ctSyncSent"), t("ctSyncAccepted"), t("ctSyncSaved")]
  });
  const latest = await followCommand(commandId, { read: readClubsTeamsCommand, onStage: index => status.stage(index) });
  if (latest.status === "applied") status.finish("success", "");
  else if (latest.final) status.finish("error", commandErrorText(latest.errorCode || latest.status));
  else status.finish("info", t("ctSyncLater"));
  return latest;
}

async function submitEntityForm({ auth, mode, entityType, fieldsSource, form }) {
  if (!form.reportValidity()) return;
  const submit = form.querySelector('button[type="submit"]');
  const message = form.querySelector(".account-command-message");
  const reauth = form.querySelector(".account-command-reauth");
  submit.disabled = true;
  message.textContent = "";
  message.dataset.kind = "";
  reauth.hidden = true;
  let accepted = false;
  try {
    const fields = Object.fromEntries(new FormData(form).entries());
    const state = auth.clubsTeams;
    const command = mode === "create"
      ? buildCreateEntityCommand({ entityType, currentEntity: state[entityType], clubEntity: state.club, fields })
      : buildReviseEntityCommand({ entityType, entity: state[entityType], fields: fieldsSource ? { ...fieldsSource, ...fields } : fields });
    const queuedPayload = await mutation("/v1/clubs-teams/commands", auth.csrfToken, {
      command_type: command.commandType,
      payload: command.payload,
      ...(command.expectedEntityVersion ? { expected_entity_version: command.expectedEntityVersion } : {})
    });
    accepted = true;
    const queued = normalizeCommandResponse(queuedPayload);
    const completed = await pollClubsTeamsCommand(queued.id, mode === "create" ? "create" : "revise");
    if (completed.status === "applied") {
      clubsTeamsFlash = { text: t("ctProfileSubmitted"), kind: "success" };
      await refreshAccountState();
      return;
    }
    if (completed.final) {
      accepted = false;
      throw new ClubsTeamsCommandError(completed.errorCode || completed.status);
    }
    clubsTeamsFlash = { text: t("commandQueued"), kind: "success" };
    await refreshAccountState();
  } catch (error) {
    if (accepted) {
      message.textContent = t("commandQueued");
      message.dataset.kind = "success";
      clubsTeamsFlash = { text: t("commandQueued"), kind: "success" };
      await refreshAccountState();
      return;
    }
    const code = error?.code || "command_rejected";
    message.textContent = commandErrorText(code);
    message.dataset.kind = "error";
    reauth.hidden = code !== "recent_auth_required";
    submit.disabled = false;
  }
}

async function openEntityForm(auth, mode, entityType) {
  const section = document.querySelector(".account-clubs-teams");
  if (!section || !["club", "team"].includes(entityType) || !["create", "revise"].includes(mode)) return;
  section.dataset.accountWorkspace = "entity";
  let fields = { displayName: "", shortName: "", descriptionRu: "", descriptionEn: "", websiteUrl: "" };
  if (mode === "revise") {
    section.innerHTML = `<p class="account-muted" role="status">${t("loadingEntity")}</p>`;
    try {
      fields = await loadApprovedEntityFields(auth.clubsTeams[entityType]);
    } catch {
      delete section.dataset.accountWorkspace;
      section.innerHTML = `<p class="account-snapshot-warning" role="alert">${t("detailUnavailable")}</p>`;
      return;
    }
  }
  section.innerHTML = entityFormMarkup({ mode, entityType, fields, hasClub: Boolean(auth.clubsTeams.club) });
  const form = section.querySelector("#account-entity-form");
  if (window.matchMedia('(max-width:760px)').matches) section.querySelector('.account-community-preview').open = false;
  const updatePreview = () => {
    const values = Object.fromEntries(new FormData(form));
    section.querySelector('[data-community-preview-name]').textContent = values.displayName || t('ctPreviewEmpty');
    section.querySelector('[data-community-preview-tag]').textContent = values.shortName || '';
    section.querySelector('[data-community-preview-description]').textContent = (language()==='ru'?values.descriptionRu:values.descriptionEn) || '';
  };
  form.addEventListener('input', updatePreview);
  form.addEventListener("submit", event => {
    event.preventDefault();
    void submitEntityForm({ auth, mode, entityType, fieldsSource: fields, form });
  });
  section.querySelector("[data-ct-cancel]")?.addEventListener("click", () => closeAccountWorkspace(auth));
  form.querySelector("input")?.focus();
}

function logoUploadMarkup(entity, currentAssetUrl) {
  return `<div class="account-logo-upload">
    <div class="account-section-heading"><h2>${escapeHtml(t("logoTitle", entity.displayName))}</h2>
      <button class="account-action" type="button" data-ct-cancel>${t("cancelEntity")}</button></div>
    <p class="account-muted">${t("logoRequirements")}</p>
    <div class="account-logo-previews">
      <figure><figcaption>${t("logoCurrent")}</figcaption>
        ${currentAssetUrl ? `<img src="${escapeHtml(currentAssetUrl)}" alt="" width="180" height="180">` : `<div class="account-logo-empty">${t("logoNone")}</div>`}</figure>
      <figure><figcaption>${t("uploadLogo")}</figcaption>
        <img data-ct-logo-preview alt="" width="180" height="180" hidden>
        <div class="account-logo-empty" data-ct-logo-placeholder>—</div></figure>
    </div>
    <label class="account-logo-picker">${t("uploadLogo")}
      <input type="file" accept="image/png,image/jpeg" data-ct-logo-file>
    </label>
    <p class="account-muted" data-ct-logo-details></p>
    <div class="account-form-actions">
      <button class="account-action account-action--primary" type="button" data-ct-logo-submit disabled>${t("logoSubmit")}</button>
    </div>
    <p class="account-command-message" data-ct-logo-status role="status" aria-live="polite"></p>
  </div>`;
}

function logoErrorText(code) {
  if (["image_too_large", "image_encoded_too_large", "http_413"].includes(code)) return t("logoTooLarge");
  if (code === "image_not_square") return t("logoNotSquare");
  if (code === "image_dimensions_too_large") return t("logoDimensionsTooLarge");
  if (["recent_auth_required", "version_conflict"].includes(code)) return commandErrorText(code);
  if (["image_required", "image_empty", "image_media_type_not_allowed", "image_decode_failed", "image_preview_unavailable"].includes(code)) return t("logoInvalid");
  return t("logoUploadFailed");
}

async function pollClubsTeamsAsset(assetId) {
  let latest = { id: assetId, status: "pending", final: false, errorCode: null };
  for (let attempt = 0; attempt < 20 && !latest.final; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    const response = await fetch(`${AUTH_BASE_URL}/v1/clubs-teams/assets/${encodeURIComponent(assetId)}`, {
      method: "GET", credentials: "include", cache: "no-store", headers: { Accept: "application/json" }
    });
    if (!response.ok) break;
    latest = normalizeAssetResponse(await response.json());
  }
  return latest;
}

async function openLogoUpload(auth, entityType) {
  const section = document.querySelector(".account-clubs-teams");
  const entity = auth.clubsTeams[entityType];
  const expectedRole = entityType === "club" ? "head" : "captain";
  if (!section || !entity || entity.role !== expectedRole || entity.pendingRevision) return;
  section.dataset.accountWorkspace = "logo";
  section.innerHTML = `<p class="account-muted" role="status">${t("loadingEntity")}</p>`;
  let profile;
  try {
    profile = await loadApprovedEntityProfile(entity);
  } catch {
    delete section.dataset.accountWorkspace;
    section.innerHTML = `<p class="account-snapshot-warning" role="alert">${t("detailUnavailable")}</p>`;
    return;
  }
  section.innerHTML = logoUploadMarkup(entity, profile.assetUrl);
  const input = section.querySelector("[data-ct-logo-file]");
  const preview = section.querySelector("[data-ct-logo-preview]");
  const placeholder = section.querySelector("[data-ct-logo-placeholder]");
  const details = section.querySelector("[data-ct-logo-details]");
  const status = section.querySelector("[data-ct-logo-status]");
  const submit = section.querySelector("[data-ct-logo-submit]");
  let selectedFile = null;
  let previewUrl = null;
  const clearPreviewUrl = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  };
  section.querySelector("[data-ct-cancel]")?.addEventListener("click", () => {
    clearPreviewUrl();
    closeAccountWorkspace(auth);
  });
  input.addEventListener("change", async () => {
    clearPreviewUrl();
    selectedFile = null;
    preview.hidden = true;
    placeholder.hidden = false;
    details.textContent = "";
    status.textContent = "";
    submit.disabled = true;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const inspected = await inspectLogoFile(file);
      previewUrl = URL.createObjectURL(file);
      preview.src = previewUrl;
      preview.hidden = false;
      placeholder.hidden = true;
      details.textContent = t("logoSelected", inspected.width, inspected.height, Math.ceil(inspected.byteSize / 1024));
      selectedFile = file;
      submit.disabled = false;
    } catch (error) {
      input.value = "";
      status.textContent = logoErrorText(error?.code);
      status.dataset.kind = "error";
    }
  });
  submit.addEventListener("click", async () => {
    if (!selectedFile || submit.disabled) return;
    submit.disabled = true;
    input.disabled = true;
    status.textContent = t("logoQueued");
    status.dataset.kind = "";
    try {
      const response = await fetch(`${AUTH_BASE_URL}/v1/clubs-teams/assets/${entity.type}/${encodeURIComponent(entity.publicId)}?expected_entity_version=${entity.rowVersion}`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json", "Content-Type": selectedFile.type, "X-CSRF-Token": auth.csrfToken },
        body: selectedFile
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const failure = new LogoUploadError(typeof payload?.detail === "string" ? payload.detail : `http_${response.status}`);
        throw failure;
      }
      const queued = normalizeAssetResponse(payload);
      const completed = await pollClubsTeamsAsset(queued.id);
      if (completed.final && completed.status !== "applied") throw new LogoUploadError(completed.errorCode || completed.status);
      clubsTeamsFlash = { text: t(completed.status === "applied" ? "logoModerationPending" : "logoQueued"), kind: "success" };
      clearPreviewUrl();
      await refreshAccountState();
    } catch (error) {
      status.textContent = logoErrorText(error?.code);
      status.dataset.kind = "error";
      submit.disabled = false;
      input.disabled = false;
    }
  });
  input.focus();
}

function syncKind(commandType) {
  if (commandType === "membership.request") return "request";
  if (commandType === "membership.resolve" || commandType === "team_club.resolve") return "resolve";
  if (commandType === "membership.leave") return "leave";
  if (commandType === "membership.remove") return "remove";
  if (commandType.startsWith("team_club.")) return "affiliation";
  return "request";
}

async function submitMembershipCommand(auth, command, button) {
  const actionId = command.commandType === "membership.resolve"
    ? String(command.payload?.action_id || "")
    : "";
  if (actionId && pendingMembershipResolutionIds.has(actionId)) return;
  if (actionId) pendingMembershipResolutionIds.add(actionId);
  button.closest(".account-membership-action-buttons")
    ?.querySelectorAll("button")
    .forEach(actionButton => { actionButton.disabled = true; });
  button.disabled = true;
  let retainPendingResolution = false;
  try {
    const payload = await mutation("/v1/clubs-teams/commands", auth.csrfToken, {
      command_type: command.commandType,
      payload: command.payload
    });
    const queued = normalizeCommandResponse(payload);
    retainPendingResolution = Boolean(actionId);
    const completed = await pollClubsTeamsCommand(queued.id, syncKind(command.commandType));
    if (completed.final && completed.status !== "applied") {
      retainPendingResolution = completed.errorCode === "action_not_pending";
      throw new ClubsTeamsCommandError(completed.errorCode || completed.status);
    }
    clubsTeamsFlash = { text: t(completed.status === "applied" ? "commandApplied" : "commandQueued"), kind: "success" };
  } catch (error) {
    if (actionId && !retainPendingResolution) pendingMembershipResolutionIds.delete(actionId);
    clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
  }
  await refreshAccountState();
}

function bindClubsTeamsActions(auth) {
  document.querySelectorAll("[data-ct-mode][data-ct-type]").forEach(button => {
      button.addEventListener("click", () => void openEntityForm(auth, button.dataset.ctMode, button.dataset.ctType));
  });
  document.querySelectorAll("[data-ct-resolve]").forEach(button => {
    button.addEventListener("click", async () => {
      const action = auth.clubsTeams.membershipActions[Number(button.dataset.ctActionIndex)];
      const decision = button.dataset.ctResolve;
      const prompt = decision === "accepted"
        ? t("confirmAccept")
        : action?.resolutionRole === "manager" ? t("ctConfirmReject", action.subjectDisplayName) : t("confirmReject");
      if (!action || !await confirmAccountAction(prompt)) return;
      try {
        void submitMembershipCommand(auth, buildMembershipResolveCommand({ action, decision }), button);
      } catch (error) {
        clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
        render(auth);
      }
    });
  });
  document.querySelectorAll("[data-ct-leave]").forEach(button => {
    button.addEventListener("click", async () => {
      const entity = auth.clubsTeams[button.dataset.ctLeave];
      if (!entity || !await confirmAccountAction(t(`ctConfirmLeave_${entity.type}`))) return;
      try {
        void submitMembershipCommand(auth, buildMembershipLeaveCommand(entity), button);
      } catch (error) {
        clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
        render(auth);
      }
    });
  });
  document.querySelectorAll("[data-ct-manage]").forEach(button => {
    button.addEventListener("click", () => {
      const type = button.dataset.ctManage;
      clubsManage = { type, tab: clubsManage?.type === type ? clubsManage.tab : "requests" };
      render(latestAccountAuth || auth);
      document.getElementById("ct-manage")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelectorAll("[data-ct-tab]").forEach(button => {
    button.addEventListener("click", () => {
      if (!clubsManage) return;
      clubsManage = { ...clubsManage, tab: button.dataset.ctTab };
      render(latestAccountAuth || auth);
    });
  });
  const manageBody = document.querySelector("[data-ct-manage-body]");
  if (manageBody && clubsManage) void mountManageTab(manageContext, auth, manageBody, auth.clubsTeams[clubsManage.type], clubsManage.tab);
  document.querySelector("[data-ct-request-cancel]")?.addEventListener("click", () => {
    history.replaceState({}, "", location.pathname + (language() === "ru" && new URLSearchParams(location.search).get("lang") === "ru" ? "?lang=ru" : ""));
    render(latestAccountAuth || auth);
  });
  document.querySelectorAll("[data-ct-upload-logo]").forEach(button => {
    button.addEventListener("click", () => void openLogoUpload(auth, button.dataset.ctUploadLogo));
  });
  document.querySelector("[data-ct-request-membership]")?.addEventListener("click", event => {
    const target = membershipRequestFromLocation();
    if (!target) return;
    try {
      const command = buildMembershipRequestCommand(target);
      history.replaceState({}, "", location.pathname);
      void submitMembershipCommand(auth, command, event.currentTarget);
    } catch (error) {
      clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
      render(auth);
    }
  });
  document.querySelectorAll("[data-ct-team-club-resolve]").forEach(button => {
    button.addEventListener("click", async () => {
      const action = auth.clubsTeams.teamClubActions[Number(button.dataset.ctTeamClubIndex)];
      const decision = button.dataset.ctTeamClubResolve;
      const prompt = decision === "accepted" ? t("confirmAccept") : t("confirmReject");
      if (!action || !await confirmAccountAction(prompt)) return;
      try {
        void submitMembershipCommand(auth, buildTeamClubResolveCommand({ action, decision }), button);
      } catch (error) {
        clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
        render(auth);
      }
    });
  });
  document.querySelector("[data-ct-affiliation-action]")?.addEventListener("click", async event => {
    const target = affiliationTargetFromLocation();
    if (!target || (target.action === "detach" && !await confirmAccountAction(t("confirmDetach")))) return;
    try {
      let command;
      if (target.action === "request") {
        command = buildTeamClubRequestCommand({ teamEntity: auth.clubsTeams.team, clubPublicId: target.targetPublicId });
      } else if (target.action === "invite") {
        command = buildTeamClubInviteCommand({ clubEntity: auth.clubsTeams.club, teamPublicId: target.targetPublicId });
      } else {
        const ownTeam = auth.clubsTeams.team?.role === "captain" && auth.clubsTeams.team.publicId === target.targetPublicId
          ? auth.clubsTeams.team : null;
        command = buildTeamClubDetachCommand({
          teamEntity: ownTeam,
          clubEntity: ownTeam ? null : auth.clubsTeams.club,
          teamPublicId: ownTeam ? null : target.targetPublicId
        });
      }
      history.replaceState({}, "", location.pathname);
      void submitMembershipCommand(auth, command, event.currentTarget);
    } catch (error) {
      clubsTeamsFlash = { text: commandErrorText(error?.code), kind: "error" };
      render(auth);
    }
  });
}

function renderSignedOut(root) {
  root.innerHTML = `
    <div class="account-card-body">
      <p class="account-muted">${t("signedOut")}</p>
      <div class="account-actions">
        <a class="account-action account-action--primary" href="${accountLoginUrl()}">${t("signIn")}</a>
      </div>
    </div>`;
}

function renderOverview(root, auth) {
  if (auth.preferences?.raceNumber) ensureRaceNumberValidityStyle(document);
  const name = auth.driver?.displayName || auth.steam?.personaName || t("title");
  const avatar = auth.steam?.avatarUrl || "/social/asg.png";
  const pending = auth.preferences?.pendingRequest;
  root.innerHTML = `
    <div class="account-card-header">
      <img class="account-avatar" src="${escapeHtml(avatar)}" alt="" referrerpolicy="no-referrer">
      <div class="account-heading">
        <div class="account-eyebrow">${t("eyebrow")}</div>
        <h1 class="account-title">${escapeHtml(name)}</h1>
      </div>
      ${numberBadge(auth.preferences)}
    </div>
    <div class="account-card-body">
      ${auth.linked ? `
        <div class="account-grid">
          <div class="account-panel">
            <h2>${t("number")}</h2>
            <div class="account-status">${
              pending
                ? t("pending", pending.raceNumber)
                : auth.preferences?.raceNumber
                  ? `#${auth.preferences.raceNumber}`
                  : t("noNumber")
            }</div>
            ${renderRaceNumberValidity(auth.preferences, language())}
          </div>
          <div class="account-panel">
            <h2>${t("discord")}</h2>
            <div class="account-status">${auth.discord?.linked ? t("linked") : t("notLinked")}</div>
          </div>
        </div>
        <div class="account-actions">
          <a class="account-action account-action--primary" href="/account/settings/">${t("settings")}</a>
          <a class="account-action" href="/account/asg-lab/">ASG Lab</a>
          <a class="account-action" href="${escapeHtml(auth.driver.profileUrl)}">${t("profile")}</a>
          <button class="account-action" id="driver-overlay-toggle" type="button" aria-expanded="false" aria-controls="driver-overlay-manager">${t("overlayButton")}</button>
        </div>
        <section class="account-overlay-manager" id="driver-overlay-manager" hidden></section>
        ${renderClubsTeams(auth)}
      ` : `<p class="account-muted">${t("noProfile")}</p>`}
    </div>`;
  if (auth.linked) {
    mountAccountOverlay(auth);
    bindClubsTeamsActions(auth);
  }
}

function mountAccountOverlay(auth) {
    mountDriverOverlayManager({
      button: document.getElementById("driver-overlay-toggle"),
      panel: document.getElementById("driver-overlay-manager"),
      authBaseUrl: AUTH_BASE_URL,
      csrfToken: auth.csrfToken,
      confirmFn: confirmAccountAction,
      copy: {
        title: t("overlayTitle"), help: t("overlayHelp"), loading: t("overlayLoading"),
        unavailable: t("overlayUnavailable"), active: t("overlayActive"), inactive: t("overlayInactive"),
        urlLabel: t("overlayUrlLabel"), copy: t("overlayCopy"), copied: t("overlayCopied"),
        copyFailed: t("overlayCopyFailed"), secret: t("overlaySecret"), options: t("overlayOptions"),
        showAvatar: t("overlayShowAvatar"), showRaceNumber: t("overlayShowNumber"), save: t("overlaySave"),
        saved: t("overlaySaved"), enable: t("overlayEnable"), rotate: t("overlayRotate"), revoke: t("overlayRevoke"),
        rotateConfirm: t("overlayRotateConfirm"), revokeConfirm: t("overlayRevokeConfirm"), failed: t("overlayFailed")
      }
    });
}

function renderTitleSettings(auth) {
  const titles = auth.titles || { enabled: false, selectedAchievementId: null, available: [] };
  const options = titles.available.map(item => `
    <option value="${escapeHtml(item.achievementId)}"${item.achievementId === titles.selectedAchievementId ? " selected" : ""}>
      ${escapeHtml(`${item.icon ? `${item.icon} ` : ""}${item.title}`)}
    </option>`).join("");
  return `
    <section class="account-title-settings" aria-labelledby="driver-title-settings-heading">
      <div class="account-title-settings-heading">
        <div>
          <h2 id="driver-title-settings-heading">${t("titleSettings")}</h2>
          <p class="account-muted">${t("titleHelp")}</p>
        </div>
        ${titles.active ? `<strong class="account-active-title"><span>${escapeHtml(titles.active.icon || "✦")}</span>${escapeHtml(titles.active.title)}</strong>` : ""}
      </div>
      ${titles.enabled && titles.available.length ? `
        <div class="account-field account-title-field">
          <label for="driver-title-select">${t("titleSettings")}</label>
          <select id="driver-title-select">
            <option value=""${titles.selectedAchievementId ? "" : " selected"}>${t("titleAutomatic")}</option>
            ${options}
          </select>
        </div>
        <button class="account-action account-action--primary" id="driver-title-save" type="button">${t("titleSave")}</button>
      ` : `<p class="account-muted">${t("titleNone")}</p>`}
    </section>`;
}

function renderSettings(root, auth) {
  const preferences = auth.preferences || {};
  const pending = preferences.pendingRequest;
  const blocked = preferences.blockedReason === "driver_banned";
  root.innerHTML = `
    <div class="account-card-header">
      <div class="account-heading">
        <div class="account-eyebrow">${t("settings")}</div>
        <h1 class="account-title">${t("numberSettings")}</h1>
      </div>
      ${numberBadge(preferences)}
    </div>
    <div class="account-card-body">
      ${renderTitleSettings(auth)}
      <section class="account-number-settings" aria-labelledby="race-number-settings-heading">
      <h2 id="race-number-settings-heading">${t("numberSettings")}</h2>
      <p class="account-muted">${t("numberHelp")}</p>
      <p class="account-muted" id="race-number-retention">${t("numberRetention")}</p>
      ${preferences.expiresAt ? `<p class="account-status">${t("numberExpires", formatMoscowDateTime(preferences.expiresAt, language() === 'en' ? 'en-GB' : 'ru-RU'))} ${language() === 'en' ? 'MSK' : 'МСК'}</p>` : ""}
      ${pending ? `<p class="account-status">${t("pending", pending.raceNumber)}</p>` : ""}
      ${preferences.numberProcessing ? `<p class="account-status">${t("numberAwaitingMain")}</p>` : ""}
      ${blocked ? `<p class="account-message" data-kind="error">${t("blocked")}</p>` : ""}
      ${preferences.nextChangeAt ? `<p class="account-status">${t("cooldown", preferences.nextChangeAt)}</p>` : ""}
      <div class="account-field">
        <label for="race-number-input">${t("numberLabel")}</label>
        <input id="race-number-input" type="number" min="1" max="999" step="1" inputmode="numeric" aria-describedby="race-number-message race-number-retention"
          ${blocked || pending || preferences.numberProcessing || preferences.nextChangeAt ? "disabled" : ""}>
      </div>
      <p class="account-message" id="race-number-message" role="status" aria-live="polite" aria-atomic="true"></p>
      <div class="account-form-actions">
        <button class="account-action account-action--primary" id="race-number-submit"
          ${blocked || pending || preferences.numberProcessing || preferences.nextChangeAt ? "disabled" : ""}>${t("submit")}</button>
        ${pending ? `<button class="account-action" id="race-number-cancel" ${blocked || preferences.numberProcessing ? "disabled" : ""}>${t("cancel")}</button>` : ""}
        ${preferences.raceNumber ? `<button class="account-action account-action--danger" id="race-number-release" ${blocked || preferences.numberProcessing || preferences.nextChangeAt ? "disabled" : ""}>${t("release")}</button>` : ""}
        <a class="account-action" href="/account/">${t("overview")}</a>
      </div>
      <div class="race-number-picker" id="race-number-picker"></div>
      </section>
      <div class="account-message" id="account-message" role="status" aria-live="polite"></div>
    </div>`;
  document.getElementById("driver-title-save")?.addEventListener("click", () => saveTitle(auth));
  document.getElementById("race-number-submit")?.addEventListener("click", () => submitNumber(auth));
  document.getElementById("race-number-cancel")?.addEventListener("click", () => cancelRequest(auth));
  document.getElementById("race-number-release")?.addEventListener("click", () => releaseNumber(auth));
  document.getElementById("race-number-input")?.addEventListener("input", event => {
    event.target.removeAttribute("aria-invalid");
    if (document.getElementById("race-number-message")?.dataset.kind === "error") {
      setMessage("", "", "race-number-message");
    }
  });
  mountRaceNumberPicker({ host: document.getElementById('race-number-picker'),
    input: document.getElementById('race-number-input'), message: document.getElementById('race-number-message'),
    authBaseUrl: AUTH_BASE_URL, preferences, language: document.documentElement.lang.startsWith('en') ? 'en' : 'ru' });
}

async function mutation(path, csrfToken, body, numberOperation) {
  const response = await fetch(`${AUTH_BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
      ...(numberOperation ? { "X-Number-Operation": numberOperation } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.detail || `http_${response.status}`);
    error.code = payload?.detail;
    throw error;
  }
  return payload;
}

async function runAction(button, action, successText, requestedNumber) {
  if (!button || button.disabled) return;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  setMessage(t("numberSending"), "info", "race-number-message");
  try {
    const intent = button.dataset.numberOperation || crypto.randomUUID();
    button.dataset.numberOperation = intent;
    const result = await action(intent);
    const { readNumberOutcome } = await import("/src/shared/race-number-authority.js");
    const receipt = await readNumberOutcome(result?.number_operation, async id => {
      const response = await fetch(`${AUTH_BASE_URL}/v1/race-number-operations/${encodeURIComponent(id)}`,
        { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(3500) });
      if (!response.ok) throw new Error("number_receipt_unavailable");
      return response.json();
    });
    delete button.dataset.numberOperation;
    const awaiting = receipt?.status === "queued";
    await refreshAccountState();
    setMessage(awaiting ? t("numberAwaitingMain") : successText, awaiting ? "info" : "success", "race-number-message");
  } catch (error) {
    const keys = {
      race_number_taken: "taken", invalid_race_number: "numberInvalid",
      race_number_already_assigned: "numberOwn", race_number_request_pending: "numberPending",
      race_number_cooldown: "numberCooldown", driver_banned: "blocked"
    };
    if (error?.code) delete button.dataset.numberOperation;
    setMessage(t(keys[error?.code] || "failed", requestedNumber), "error", "race-number-message");
    if (error?.code === 'race_number_taken') document.getElementById('race-number-picker')?.dispatchEvent(new Event('race-number-refresh'));
    if (["race_number_taken", "invalid_race_number", "race_number_already_assigned"].includes(error?.code)) {
      document.getElementById("race-number-input")?.setAttribute("aria-invalid", "true");
    }
    document.getElementById("race-number-message")?.scrollIntoView({ block: "nearest" });
    button.disabled = false;
  } finally {
    button.removeAttribute("aria-busy");
  }
}

function submitNumber(auth) {
  const input = document.getElementById("race-number-input");
  const number = Number(input?.value);
  if (!Number.isInteger(number) || number < 1 || number > 999) {
    setMessage(t("numberInvalid"), "error", "race-number-message");
    input?.setAttribute("aria-invalid", "true");
    document.getElementById("race-number-message")?.scrollIntoView({ block: "nearest" });
    return;
  }
  const button = document.getElementById("race-number-submit");
  void runAction(
    button,
    key => mutation("/v1/me/race-number", auth.csrfToken, { race_number: number }, key),
    t("submitted"),
    number
  );
}

function cancelRequest(auth) {
  const button = document.getElementById("race-number-cancel");
  void runAction(
    button,
    key => mutation("/v1/me/race-number/cancel", auth.csrfToken, undefined, key),
    t("cancelled")
  );
}

async function releaseNumber(auth) {
  if (!await confirmAccountAction(t("releaseConfirm"))) return;
  const button = document.getElementById("race-number-release");
  void runAction(
    button,
    key => mutation("/v1/me/race-number", auth.csrfToken, { race_number: null }, key),
    t("released")
  );
}

async function saveTitle(auth) {
  const select = document.getElementById("driver-title-select");
  const button = document.getElementById("driver-title-save");
  if (!select || !button || button.disabled) return;
  button.disabled = true;
  setMessage("");
  try {
    await mutation("/v1/me/title", auth.csrfToken, {
      achievement_id: select.value || null
    });
    flashMessage = { text: t("titleSaved"), kind: "success" };
    await refreshAccountState();
  } catch {
    setMessage(t("titleFailed"), "error");
    button.disabled = false;
  }
}

function render(auth) {
  const root = document.getElementById("account-content");
  if (!root) return;
  document.documentElement.lang = language();
  document.title = document.body.dataset.accountPage === "settings"
    ? (language() === "ru" ? "Настройки профиля | ASG Racing" : "Profile Settings | ASG Racing")
    : (language() === "ru" ? "Личный кабинет пилота | ASG Racing" : "Driver Account | ASG Racing");
  if (!auth?.authenticated) {
    renderSignedOut(root);
  } else if (document.body.dataset.accountPage === "settings") {
    if (!auth.linked) renderOverview(root, auth);
    else renderSettings(root, auth);
  } else {
    renderOverview(root, auth);
  }
  accountPresentation?.(root, auth);
  if (flashMessage.text) {
    setMessage(flashMessage.text, flashMessage.kind, flashMessage.target);
  }
}

function initializeLegacyAccount() {
document.querySelectorAll("[data-account-copy]").forEach(element => {
  element.textContent = t(element.dataset.accountCopy);
});

function closeNavigationGroups() {
  document.querySelectorAll(".top-nav-group.is-open").forEach(group => {
    group.classList.remove("is-open");
    group.querySelector(".top-nav-group-toggle")?.setAttribute("aria-expanded", "false");
    const menu = group.querySelector(".top-nav-group-menu");
    if (menu) menu.hidden = true;
  });
}

document.querySelectorAll(".top-nav-group").forEach(group => {
  const toggle = group.querySelector(".top-nav-group-toggle");
  const menu = group.querySelector(".top-nav-group-menu");
  toggle?.addEventListener("click", event => {
    event.stopPropagation();
    const open = !group.classList.contains("is-open");
    closeNavigationGroups();
    group.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (menu) menu.hidden = !open;
  });
});
document.addEventListener("click", event => {
  if (!event.target.closest(".top-nav-group")) closeNavigationGroups();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeNavigationGroups();
});

document.querySelectorAll(".lang-btn[data-lang]").forEach(button => {
  button.addEventListener("click", async () => {
    setPageLocale(button.dataset.lang, { documentRef: document, windowRef: window });
    location.assign(currentPageLanguageHref(button.dataset.lang, window.location));
  });
  button.classList.toggle("active", button.dataset.lang === language());
});

applyLocalizedNavigation(language(), document, window);

controller = createAuthHeaderController({ onAuthChange: handleAccountAuthChange });

}

// V2 reuses account actions while its existing header owns authentication.
export function mountAccountWorkspace({ refreshAuth, onRender, confirmAction } = {}) {
  controller = { refresh: refreshAuth };
  accountPresentation = onRender;
  if (confirmAction) confirmAccountAction = confirmAction;
  return { update: handleAccountAuthChange, mountOverlay: mountAccountOverlay };
}

if (!document.documentElement.dataset.v2Page) initializeLegacyAccount();
