// Leader panel of the account club section: requests, roster, invitations, affiliation and profile.
// It lives apart from account.js so the account bundle stays within its budget and the panel
// has its own cap. Shared helpers (copy, dates, commands, confirmation) come in through ctx.
import {
  ClubsTeamsCommandError,
  buildMembershipInviteBatchCommands,
  buildMembershipRemoveCommand,
  buildTeamClubDetachCommand,
  normalizeCommandResponse
} from "./clubs-teams-command-model.js?v=20261116paragraphs1";
import { createHttpClient } from "../../shared/http-client.js";
import { createPilotSearch } from "./pilot-search-model.js?v=20261111readers1";

// Strings of the panel; account.js merges them into its COPY so t() keeps one lookup.
export const MANAGE_COPY = {
  en: {
    ctRole_head: "Head",
    ctRole_captain: "Captain",
    ctRole_member: "Member",
    logoStatus_pending: "Logo awaiting moderation",
    logoStatus_approved: "Logo approved",
    logoStatus_rejected: "Logo rejected",
    logoStatus_superseded: "Logo replaced by a newer revision",
    logoRejectedReason: value => `Moderator comment: ${value}`,
    selectedPilots: (count, limit) => `${count} of ${limit} selected`,
    sendBatchInvites: count => `Send ${count} invitation${count === 1 ? "" : "s"}`,
    confirmBatchInvites: count => `Send ${count} independent invitation${count === 1 ? "" : "s"}?`,
    batchInvitesQueued: (queued, total) => `${queued} of ${total} invitations were queued.`,
    batchInvitesRejected: names => `Not queued: ${names}.`,
    batchInviteLimit: limit => `You can select up to ${limit} pilots in this batch.`,
    teamInviteFull: "All four team places are occupied or reserved by pending invitations.",
    pilotSearch: "Search by pilot name",
    pilotSearchCount: count => `${count} pilots found`,
    showMorePilots: count => `Show ${count} more`,
    noPilotResults: "No matching available pilots.",
    rosterUnavailable: "The current roster or pilot index is unavailable.",
    ctManageTitle: (kind, name) => `Manage · ${kind}`,
    ctTabRequests: 'Requests',
    ctTabRoster: 'Roster',
    ctTabInvite: 'Invite',
    ctTabTeams: 'Club teams',
    ctTabClub: 'Club',
    ctTabProfile: 'Profile',
    ctRequestsHint_club: 'A driver joins the club as soon as you accept; points count from the next race. Unanswered requests close after 7 days.',
    ctRequestsHint_team: 'A driver joins the team as soon as you accept; points count from the next race. A team has at most 4 drivers.',
    ctNoRequests: 'No new requests. Invite drivers yourself on the Invite tab.',
    ctTeamRequests: 'Teams and clubs',
    ctNoTeamRequests: 'No affiliation requests.',
    ctRosterHint: n => `${n} in the roster. The roster is public on the page.`,
    ctRosterLeaderNote: 'Only administrators can transfer leadership or close the community — contact support. As the leader you cannot leave.',
    ctColPilot: 'Driver',
    ctColRole: 'Role',
    ctColTeam: 'Team',
    ctColUntil: 'Until',
    ctColSent: 'Sent',
    ctAccept: 'Accept',
    ctReject: 'Reject',
    ctRemove: 'Remove',
    ctDetach: 'Detach',
    ctTeamsHint: 'Club teams race under its name. Invite a team from its catalog page with “Invite team to my club”.',
    ctNoTeams: 'The club has no teams yet.',
    ctClubHint: 'A team can race for a club or stay independent. The club head approves affiliation: open the club page and choose “Request team affiliation”.',
    ctTeamClub: name => `The team races for “${name}”`,
    ctTeamIndependent: 'The team is independent.',
    ctProfileHint: 'Name, description, website and logo are published after administrator review, usually within a day. The current version stays visible until then.',
    ctEditProfile: 'Edit profile',
    ctConfirmRemove: name => `Remove ${name}? Their races stop scoring from now on; points already earned stay. They can return by a new request or invitation.`,
    ctConfirmDetach: name => `Detach team “${name}”? It becomes independent, and its drivers leave the club together with it. Points already earned stay with the club. The team can return by a new request.`,
    ctErrors: {
      name_taken: 'This name is already taken by a club or team.',
      version_conflict: 'The profile changed. Refresh the account and repeat.',
      action_not_pending: 'This request or invitation is already closed.',
      action_pending: 'A request or invitation is already waiting for an answer.',
      incompatible_membership: 'The driver’s club and team must match. Leave the other club or team first.',
      club_membership_required: 'Join the club first, then create its team.',
      independent_team_requires_no_club: 'A club member creates a team under that club. Refresh the account.',
      already_member: 'Already a member of a club or team.', already_in_club: 'You already belong to a club.', already_in_team: 'You already belong to a team.',
      not_member: 'The driver is no longer in the roster.',
      team_full: 'The team already has four drivers.',
      team_membership_blocks_club_exit: 'The driver races for this club’s team. Leave the team first.',
      team_already_affiliated: 'The team already belongs to a club.', not_affiliated: 'The team is already independent.',
      leadership_transfer_required: 'The club head races in this team. They must leave the team first, or an administrator must transfer the club.',
      entity_not_approved: 'The club or team is suspended or not approved yet.', entity_not_found: 'The club or team was not found. Refresh the page.', entity_archived: 'The club or team is archived.', invalid_state: 'This is unavailable in the current status.',
      forbidden: 'Only the leader can do this.', driver_banned: 'Unavailable while you are banned.', discord_link_required: 'Link Discord first.', identity_links_required: 'Link Discord first.',
      invalid_fields: 'Check the name, field lengths and website address.', invalid_website: 'Check the website address.', invalid_field: 'Check field lengths and the website address.', invalid_name: 'Check the name.', invalid_payload: 'The text contains characters that cannot be saved.',
      command_expired: 'The server did not take the command in time. Repeat it.', expired: 'The server did not take the command in time. Repeat it.'
    },
    ctWithdraw: 'Withdraw',
    ctConfirmWithdraw: name => `Withdraw “${name}”? The record is closed for good and the name becomes free. You can then join or create another one.`,
  },
  ru: {
    teamInviteFull: "\u0412\u0441\u0435 \u0447\u0435\u0442\u044b\u0440\u0435 \u043c\u0435\u0441\u0442\u0430 \u0432 \u043a\u043e\u043c\u0430\u043d\u0434\u0435 \u0437\u0430\u043d\u044f\u0442\u044b \u0438\u043b\u0438 \u0437\u0430\u0440\u0435\u0437\u0435\u0440\u0432\u0438\u0440\u043e\u0432\u0430\u043d\u044b \u043e\u0436\u0438\u0434\u0430\u044e\u0449\u0438\u043c\u0438 \u043f\u0440\u0438\u0433\u043b\u0430\u0448\u0435\u043d\u0438\u044f\u043c\u0438.",
    logoStatus_pending: "Логотип ожидает модерации",
    logoStatus_approved: "Логотип утверждён",
    logoStatus_rejected: "Логотип отклонён",
    logoStatus_superseded: "Логотип заменён более новой версией",
    logoRejectedReason: value => `Комментарий модератора: ${value}`,
    selectedPilots: (count, limit) => `Выбрано: ${count} из ${limit}`,
    sendBatchInvites: count => `Отправить приглашения (${count})`,
    confirmBatchInvites: count => `Отправить отдельные приглашения выбранным пилотам (${count})?`,
    batchInvitesQueued: (queued, total) => `Поставлено в очередь: ${queued} из ${total}.`,
    batchInvitesRejected: names => `Не поставлены в очередь: ${names}.`,
    batchInviteLimit: limit => `В эту пачку можно выбрать не более ${limit} пилотов.`,
    pilotSearch: "Поиск по имени пилота",
    pilotSearchCount: count => `Найдено пилотов: ${count}`,
    showMorePilots: count => `Показать ещё: ${count}`,
    noPilotResults: "Подходящие пилоты не найдены.",
    rosterUnavailable: "Не удалось загрузить актуальный состав или список пилотов.",
    ctRole_head: "Руководитель",
    ctRole_captain: "Капитан",
    ctRole_member: "Участник",
    ctManageTitle: (kind, name) => `Управление · ${kind}`,
    ctTabRequests: 'Заявки',
    ctTabRoster: 'Состав',
    ctTabInvite: 'Пригласить',
    ctTabTeams: 'Команды клуба',
    ctTabClub: 'Клуб',
    ctTabProfile: 'Профиль',
    ctRequestsHint_club: 'Пилот попадает в клуб сразу после «Принять», его очки идут клубу со следующей гонки. Заявка без ответа закрывается через 7 дней.',
    ctRequestsHint_team: 'Пилот попадает в команду сразу после «Принять», его очки идут команде со следующей гонки. В команде не больше 4 пилотов.',
    ctNoRequests: 'Новых заявок нет. Пригласите пилотов сами — вкладка «Пригласить».',
    ctTeamRequests: 'Команды и клубы',
    ctNoTeamRequests: 'Запросов о привязке нет.',
    ctRosterHint: n => `В составе ${n}. Состав виден всем на странице.`,
    ctRosterLeaderNote: 'Передать руководство или закрыть сообщество может только администрация — напишите в поддержку. Пока вы руководитель, выйти нельзя.',
    ctColPilot: 'Пилот',
    ctColRole: 'Роль',
    ctColTeam: 'Команда',
    ctColUntil: 'Срок',
    ctColSent: 'Подана',
    ctAccept: 'Принять',
    ctReject: 'Отклонить',
    ctRemove: 'Исключить',
    ctDetach: 'Отвязать',
    ctTeamsHint: 'Команды клуба выступают под его именем. Пригласить команду можно с её страницы в каталоге — кнопка «Пригласить команду в мой клуб».',
    ctNoTeams: 'У клуба пока нет команд.',
    ctClubHint: 'Команда может выступать за клуб или быть независимой. Привязку подтверждает руководитель клуба: откройте страницу клуба и нажмите «Заявка на привязку команды».',
    ctTeamClub: name => `Команда выступает за «${name}»`,
    ctTeamIndependent: 'Команда независимая.',
    ctProfileHint: 'Название, описание, сайт и логотип публикуются после проверки администрацией — обычно в течение суток. До решения на странице остаётся текущая версия.',
    ctEditProfile: 'Изменить профиль',
    ctConfirmRemove: name => `Исключить ${name}? С этого момента его гонки не приносят очков. Уже набранные очки остаются. Вернуться он сможет по новой заявке или приглашению.`,
    ctConfirmDetach: name => `Отвязать команду «${name}»? Она станет независимой, её пилоты выйдут из клуба вместе с ней. Набранные очки останутся у клуба. Вернуться можно по новой заявке.`,
    ctErrors: {
      name_taken: 'Название уже занято клубом или командой.',
      version_conflict: 'Профиль изменился. Обновите кабинет и повторите.',
      action_not_pending: 'Эта заявка или приглашение уже закрыты.',
      action_pending: 'Заявка или приглашение уже ждёт ответа.',
      incompatible_membership: 'Клуб и команда пилота должны совпадать. Сначала нужно выйти из другого клуба или команды.',
      club_membership_required: 'Сначала вступите в клуб, затем создавайте его команду.',
      independent_team_requires_no_club: 'Участник клуба создаёт команду этого клуба. Обновите кабинет.',
      already_member: 'Пилот уже состоит в клубе или команде.', already_in_club: 'Вы уже состоите в клубе.', already_in_team: 'Вы уже состоите в команде.',
      not_member: 'Пилота уже нет в составе.',
      team_full: 'В команде уже четыре пилота.',
      team_membership_blocks_club_exit: 'Пилот выступает за команду этого клуба. Сначала нужно выйти из команды.',
      team_already_affiliated: 'Команда уже состоит в клубе.', not_affiliated: 'Команда уже независима.',
      leadership_transfer_required: 'В этой команде состоит руководитель клуба. Сначала он должен выйти из команды, либо администратор передаст руководство клубом.',
      entity_not_approved: 'Клуб или команда приостановлены или ещё не одобрены.', entity_not_found: 'Клуб или команда не найдены. Обновите страницу.', entity_archived: 'Клуб или команда в архиве.', invalid_state: 'В текущем статусе это недоступно.',
      forbidden: 'Это может только руководитель.', driver_banned: 'Недоступно, пока действует бан.', discord_link_required: 'Сначала привяжите Discord.', identity_links_required: 'Сначала привяжите Discord.',
      invalid_fields: 'Проверьте название, длину полей и адрес сайта.', invalid_website: 'Проверьте адрес сайта.', invalid_field: 'Проверьте длину полей и адрес сайта.', invalid_name: 'Проверьте название.', invalid_payload: 'В тексте есть символы, которые нельзя сохранить.',
      command_expired: 'Сервер не успел принять команду. Повторите её.', expired: 'Сервер не успел принять команду. Повторите её.'
    },
    ctWithdraw: 'Отозвать',
    ctConfirmWithdraw: name => `Отозвать «${name}»? Запись закроется навсегда, название освободится. После этого можно вступить в другое сообщество или создать новое.`,
  }
};

export function renderManagePanel(ctx, state, entity, tab) {
  const actions = ctx.managerActions(state, entity);
  const tabs = [
    ["requests", ctx.t("ctTabRequests"), actions.count],
    ["roster", ctx.t("ctTabRoster"), 0],
    ["invite", ctx.t("ctTabInvite"), 0],
    ["affiliation", ctx.t(entity.type === "club" ? "ctTabTeams" : "ctTabClub"), 0],
    ["profile", ctx.t("ctTabProfile"), 0]
  ];
  return `<div class="ct-manage" id="ct-manage" data-ct-manage-panel="${entity.type}"${tab === "invite" ? ' data-account-workspace="manage"' : ""}>
    <div class="ct-manage-head">
      <div><span class="account-membership-kind">${ctx.escapeHtml(ctx.t("ctManageTitle", ctx.t(entity.type)))}</span><strong>${ctx.escapeHtml(entity.displayName)}</strong></div>
      ${state.club?.role === "head" && state.team?.role === "captain" && state.club.status === "approved" && state.team.status === "approved"
        ? `<div class="ct-switch" role="group">${["club", "team"].map(type => `<button type="button" data-ct-manage="${type}" aria-pressed="${entity.type === type}">${ctx.t(type)}</button>`).join("")}</div>` : ""}
    </div>
    <div class="ct-tabs" role="tablist">${tabs.map(([key, title, count]) => `<button type="button" role="tab" data-ct-tab="${key}" aria-selected="${tab === key}">${ctx.escapeHtml(title)}${count ? `<b>${count}</b>` : ""}</button>`).join("")}</div>
    <div class="ct-manage-body" data-ct-manage-body>${tab === "requests" ? renderRequestsTab(ctx, state, entity, actions) : tab === "profile" ? renderProfileTab(ctx, entity) : `<p class="account-muted" role="status">${ctx.t("loadingEntity")}</p>`}</div>
  </div>`;
}

function renderRequestsTab(ctx, state, entity, actions) {
  const rows = actions.membership.map(action => {
    const index = state.membershipActions.indexOf(action);
    const resolving = ctx.pendingResolutions.has(ctx.membershipActionKey(action));
    return `<tr><td><a href="/driver/?id=${encodeURIComponent(action.subjectPublicId)}">${ctx.escapeHtml(action.subjectDisplayName)}</a></td>
      <td data-label="${ctx.t("ctColSent")}">${ctx.escapeHtml(ctx.formatAccountDate(action.createdAt))}</td>
      <td data-label="${ctx.t("ctColUntil")}">${ctx.escapeHtml(ctx.formatAccountDate(action.expiresAt))}</td>
      <td class="ct-row-actions"><button class="account-action account-action--primary" type="button" data-ct-resolve="accepted" data-ct-action-index="${index}"${resolving ? " disabled" : ""}>${ctx.t("ctAccept")}</button><button class="account-action" type="button" data-ct-resolve="rejected" data-ct-action-index="${index}"${resolving ? " disabled" : ""}>${ctx.t("ctReject")}</button></td></tr>`;
  }).join("");
  const teams = actions.affiliation.map(action => {
    const index = state.teamClubActions.indexOf(action);
    const other = entity.type === "club"
      ? `<a href="${ctx.entityHref("team", action.teamSlug)}">${ctx.escapeHtml(action.teamDisplayName)}</a>`
      : `<a href="${ctx.entityHref("club", action.clubSlug)}">${ctx.escapeHtml(action.clubDisplayName)}</a>`;
    return `<tr><td>${other}</td><td data-label="${ctx.t("ctColUntil")}">${ctx.escapeHtml(ctx.formatAccountDate(action.expiresAt))}</td>
      <td class="ct-row-actions"><button class="account-action account-action--primary" type="button" data-ct-team-club-resolve="accepted" data-ct-team-club-index="${index}">${ctx.t("ctAccept")}</button><button class="account-action" type="button" data-ct-team-club-resolve="rejected" data-ct-team-club-index="${index}">${ctx.t("ctReject")}</button></td></tr>`;
  }).join("");
  return `<p class="account-muted">${ctx.t(`ctRequestsHint_${entity.type}`)}</p>
    ${rows ? `<div class="page-table-scroll"><table class="page-table ct-table"><thead><tr><th>${ctx.t("ctColPilot")}</th><th>${ctx.t("ctColSent")}</th><th>${ctx.t("ctColUntil")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="account-muted">${ctx.t("ctNoRequests")}</p>`}
    <h3 class="ct-sub">${ctx.t("ctTeamRequests")}</h3>
    ${teams ? `<div class="page-table-scroll"><table class="page-table ct-table"><thead><tr><th>${ctx.t(entity.type === "club" ? "ctColTeam" : "club")}</th><th>${ctx.t("ctColUntil")}</th><th></th></tr></thead><tbody>${teams}</tbody></table></div>` : `<p class="account-muted">${ctx.t("ctNoTeamRequests")}</p>`}`;
}

function renderProfileTab(ctx, entity) {
  const logo = entity.logoModeration
    ? `<span class="status-badge ${entity.logoModeration.status === "approved" ? "status-applied" : entity.logoModeration.status === "rejected" ? "status-rejected" : "status-pending"}">${ctx.escapeHtml(ctx.t(`logoStatus_${entity.logoModeration.status}`))}</span>${entity.logoModeration.reason ? `<p class="account-membership-hint">${ctx.escapeHtml(ctx.t("logoRejectedReason", entity.logoModeration.reason))}</p>` : ""}`
    : "";
  return `<p class="account-muted">${ctx.t("ctProfileHint")}</p>
    ${entity.pendingRevision ? `<p><span class="status-badge status-pending">${ctx.t("ctProfilePending")}</span></p>` : ""}
    ${entity.revisionRejectionReason ? `<p class="account-snapshot-warning">${ctx.escapeHtml(entity.revisionRejectionReason)}</p>` : ""}
    ${logo}
    <div class="account-membership-action-buttons">
      <button class="account-action account-action--primary" type="button" data-ct-mode="revise" data-ct-type="${entity.type}"${entity.pendingRevision ? " disabled" : ""}>${ctx.t("ctEditProfile")}</button>
      <button class="account-action" type="button" data-ct-upload-logo="${entity.type}"${entity.pendingRevision ? " disabled" : ""}>${ctx.t("uploadLogo")}</button>
    </div>`;
}

function rosterTabMarkup(ctx, entity, roster) {
  const leader = ctx.leaderRole(entity.type);
  const rows = roster.map(member => `<tr><td><a href="/driver/?id=${encodeURIComponent(member.public_id)}">${ctx.escapeHtml(member.display_name)}</a></td>
      <td data-label="${ctx.t("ctColRole")}">${member.role === "member" ? ctx.t("ctRole_member") : `<span class="status-badge status-applied">${ctx.t(`ctRole_${leader}`)}</span>`}</td>
      <td data-label="Elo">${member.elo === null ? "—" : Math.round(member.elo)}</td>
      <td data-label="SR">${member.safety_rating === null ? "—" : Number(member.safety_rating).toFixed(2)}</td>
      <td class="ct-row-actions">${member.role === "member" ? `<button class="account-action account-action--danger" type="button" data-ct-remove-member="${ctx.escapeHtml(member.public_id)}" data-ct-member-name="${ctx.escapeHtml(member.display_name)}">${ctx.t("ctRemove")}</button>` : ""}</td></tr>`).join("");
  return `<p class="account-muted">${ctx.escapeHtml(ctx.t("ctRosterHint", roster.length))}</p>
    <div class="page-table-scroll"><table class="page-table ct-table"><thead><tr><th>${ctx.t("ctColPilot")}</th><th>${ctx.t("ctColRole")}</th><th>Elo</th><th>SR</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="account-muted">${ctx.t("ctRosterLeaderNote")}</p>`;
}

function inviteTabMarkup(ctx) {
  return `<div class="account-pilot-search">
      <label>${ctx.t("pilotSearch")}<input type="search" maxlength="80" autocomplete="off" data-ct-pilot-search></label>
      <p class="account-command-message" data-ct-invite-status role="status" aria-live="polite"></p>
      <p class="account-muted" data-ct-pilot-count aria-live="polite" hidden></p>
      <div class="account-pilot-results" role="list" aria-live="polite"></div>
      <button class="account-action" type="button" data-ct-show-more hidden></button>
      <div class="account-invite-batch" data-ct-invite-batch>
        <span data-ct-selected-count></span>
        <button class="account-action account-action--primary" type="button" data-ct-send-invites disabled></button>
      </div>
    </div>`;
}

function affiliationTabMarkup(ctx, entity, detail) {
  if (entity.type === "club") {
    const teams = detail.teams || [];
    return `<p class="account-muted">${ctx.t("ctTeamsHint")}</p>
      ${teams.length ? `<div class="page-table-scroll"><table class="page-table ct-table"><thead><tr><th>${ctx.t("ctColTeam")}</th><th></th></tr></thead><tbody>${teams.map(team => `<tr><td><a href="${ctx.entityHref("team", team.slug)}">${ctx.escapeHtml(team.display_name)}</a></td>
        <td class="ct-row-actions"><button class="account-action account-action--danger" type="button" data-ct-detach-team="${ctx.escapeHtml(team.public_id)}" data-ct-team-name="${ctx.escapeHtml(team.display_name)}">${ctx.t("ctDetach")}</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="account-muted">${ctx.t("ctNoTeams")}</p>`}
      <div class="account-membership-action-buttons"><a class="account-action" href="/teams/?type=teams">${ctx.t("ctFindTeam")}</a></div>`;
  }
  return detail.club
    ? `<p class="account-muted">${ctx.escapeHtml(ctx.t("ctTeamClub", detail.club.display_name))}</p>
      <div class="account-membership-action-buttons"><a class="account-action" href="${ctx.entityHref("club", detail.club.slug)}">${ctx.t("ctPage")}</a><button class="account-action account-action--danger" type="button" data-ct-detach-own>${ctx.t("ctDetach")}</button></div>`
    : `<p class="account-muted">${ctx.t("ctTeamIndependent")} ${ctx.t("ctClubHint")}</p>
      <div class="account-membership-action-buttons"><a class="account-action" href="/teams/">${ctx.t("ctFindClub")}</a></div>`;
}

// Fills the active tab of the leader panel. Roster, invite and affiliation tabs need the public detail.
export async function mountManageTab(ctx, auth, body, entity, tab) {
  if (!["roster", "invite", "affiliation"].includes(tab)) return;
  let detail;
  try {
    detail = await ctx.loadDetail(entity);
  } catch {
    if (body.isConnected) body.innerHTML = `<p class="account-snapshot-warning" role="alert">${ctx.t("rosterUnavailable")}</p>`;
    return;
  }
  if (!body.isConnected) return;
  if (tab === "roster") {
    body.innerHTML = rosterTabMarkup(ctx, entity, detail.roster);
    body.querySelectorAll("[data-ct-remove-member]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!await ctx.confirm(ctx.t("ctConfirmRemove", button.dataset.ctMemberName || ""))) return;
        try {
          void ctx.submit(auth, buildMembershipRemoveCommand({ entity, subjectPublicId: button.dataset.ctRemoveMember }), button);
        } catch (error) {
          ctx.fail(auth, error);
        }
      });
    });
    return;
  }
  if (tab === "affiliation") {
    body.innerHTML = affiliationTabMarkup(ctx, entity, detail);
    body.querySelectorAll("[data-ct-detach-team]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!await ctx.confirm(ctx.t("ctConfirmDetach", button.dataset.ctTeamName || ""))) return;
        try {
          void ctx.submit(auth, buildTeamClubDetachCommand({ clubEntity: entity, teamPublicId: button.dataset.ctDetachTeam }), button);
        } catch (error) {
          ctx.fail(auth, error);
        }
      });
    });
    body.querySelector("[data-ct-detach-own]")?.addEventListener("click", async event => {
      if (!await ctx.confirm(ctx.t("ctConfirmDetach", entity.displayName))) return;
      try {
        void ctx.submit(auth, buildTeamClubDetachCommand({ teamEntity: entity }), event.currentTarget);
      } catch (error) {
        ctx.fail(auth, error);
      }
    });
    return;
  }
  mountInviteTab(ctx, auth, body, entity, detail);
}

function mountInviteTab(ctx, auth, body, entity, detail) {
  const entityType = entity.type;
  const client = createHttpClient({ fetchImpl: globalThis.fetch, defaultTimeoutMs: 8000 });
  const pilotSearch = createPilotSearch({client,dataBaseUrl:ctx.dataBaseUrl()});
  let pilots=[],morePilots=false,searchTicket=0,searchTimer;
  const rosterIds = detail.roster.map(member => member.public_id);
  const pendingInviteIds = new Set([
    ...auth.clubsTeams.pendingInvites
      .filter(invite => invite.targetType === entityType)
      .map(invite => invite.subjectPublicId),
    ...auth.clubsTeams.membershipActions
      .filter(action => action.actionType === "invitation"
        && action.targetType === entityType
        && action.targetPublicId === entity.publicId)
      .map(action => action.subjectPublicId)
  ]);
  const selectedPilots = new Map();
  body.innerHTML = inviteTabMarkup(ctx);
  const input = body.querySelector("[data-ct-pilot-search]");
  const results = body.querySelector(".account-pilot-results");
  const inviteStatus = body.querySelector("[data-ct-invite-status]");
  const resultCount = body.querySelector("[data-ct-pilot-count]");
  const showMore = body.querySelector("[data-ct-show-more]");
  const selectedCount = body.querySelector("[data-ct-selected-count]");
  const sendInvites = body.querySelector("[data-ct-send-invites]");
  const pageSize = 50;
  const availableTeamPlaces = entityType === "team"
    ? Math.max(0, 4 - detail.roster.length - pendingInviteIds.size)
    : 20;
  const batchLimit = Math.min(20, availableTeamPlaces);
  let visibleLimit = pageSize;
  const renderBatch = () => {
    selectedCount.textContent = ctx.t("selectedPilots", selectedPilots.size, batchLimit);
    sendInvites.textContent = ctx.t("sendBatchInvites", selectedPilots.size);
    sendInvites.disabled = selectedPilots.size === 0;
  };
  const renderResults = () => {
    const queryReady = input.value.normalize("NFKC").trim().length >= 2;
    const matches = pilots;
    const visibleMatches = matches.slice(0, visibleLimit);
    const teamCapacityReached = batchLimit === 0;
    results.innerHTML = visibleMatches.length ? visibleMatches.map(pilot => `<div class="account-pilot-result" role="listitem">
      <label><input type="checkbox" data-ct-select-pilot="${pilot.publicId}" data-ct-pilot-name="${ctx.escapeHtml(pilot.displayName)}"
        ${selectedPilots.has(pilot.publicId) ? "checked" : ""}
        ${!selectedPilots.has(pilot.publicId) && selectedPilots.size >= batchLimit ? "disabled" : ""}>
        <span>${ctx.escapeHtml(pilot.displayName)}</span></label>
      <a href="/driver/?id=${encodeURIComponent(pilot.publicId)}">${ctx.t("profile")}</a>
    </div>`).join("") : (queryReady ? `<p class="account-muted">${ctx.t("noPilotResults")}</p>` : "");
    resultCount.hidden = !queryReady;
    resultCount.textContent = queryReady ? ctx.t("pilotSearchCount", matches.length) : "";
    const remaining = Math.max(0, matches.length - visibleMatches.length);
    showMore.hidden = remaining === 0 && !morePilots;
    showMore.textContent = morePilots ? ctx.t("showMorePilots",pageSize) : remaining ? ctx.t("showMorePilots", Math.min(pageSize, remaining)) : "";
    if (inviteStatus && teamCapacityReached) inviteStatus.textContent = ctx.t("teamInviteFull");
    results.querySelectorAll("[data-ct-select-pilot]").forEach(checkbox => {
      checkbox.addEventListener("change", () => {
        const publicId = checkbox.dataset.ctSelectPilot;
        if (checkbox.checked) {
          if (selectedPilots.size >= batchLimit) {
            checkbox.checked = false;
            inviteStatus.textContent = ctx.t("batchInviteLimit", batchLimit);
            return;
          }
          selectedPilots.set(publicId, checkbox.dataset.ctPilotName || publicId);
        } else {
          selectedPilots.delete(publicId);
        }
        inviteStatus.textContent = "";
        renderBatch();
        renderResults();
      });
    });
  };
  const searchResults = async () => {
    const ticket=++searchTicket,query=input.value;
    pilotSearch.cancel();
    if(query.normalize('NFKC').trim().length<2){pilots=[];morePilots=false;renderResults();return;}
    showMore.disabled=true;
    try {
      const result=await pilotSearch.search(query,{limit:visibleLimit,excludedPublicIds:[...rosterIds,...pendingInviteIds]});
      if(ticket!==searchTicket||!input.isConnected||input.value!==query)return;
      pilots=result.items;morePilots=result.more;renderResults();
    }catch(error){if(ticket===searchTicket&&input.isConnected&&error.name!=='AbortError')results.textContent=ctx.t('rosterUnavailable');}
    finally{if(ticket===searchTicket)showMore.disabled=false;}
  };
  input.addEventListener("input", () => {
    visibleLimit = pageSize;clearTimeout(searchTimer);++searchTicket;pilotSearch.cancel();
    pilots=[];morePilots=false;renderResults();
    searchTimer=setTimeout(()=>void searchResults(),250);
  });
  showMore.addEventListener("click", () => {
    visibleLimit += pageSize;
    void searchResults();
  });
  sendInvites.addEventListener("click", async () => {
    const recipients = [...selectedPilots.entries()].map(([publicId, displayName]) => ({ publicId, displayName }));
    if (!recipients.length || !await ctx.confirm(ctx.t("confirmBatchInvites", recipients.length))) return;
    sendInvites.disabled = true;
    input.disabled = true;
    inviteStatus.textContent = ctx.t("commandQueued");
    const commands = buildMembershipInviteBatchCommands({
      entity,
      subjectPublicIds: recipients.map(recipient => recipient.publicId)
    });
    const outcomes = await Promise.allSettled(commands.map(command => ctx.mutation("/v1/clubs-teams/commands", auth.csrfToken, {
      command_type: command.commandType,
      payload: command.payload
    }).then(payload => {
      const normalized = normalizeCommandResponse(payload);
      if (normalized.final && normalized.status !== "applied") {
        throw new ClubsTeamsCommandError(normalized.errorCode || normalized.status);
      }
      return normalized;
    })));
    const rejectedNames = [];
    outcomes.forEach((outcome, index) => {
      if (outcome.status === "fulfilled") pendingInviteIds.add(recipients[index].publicId);
      else rejectedNames.push(recipients[index].displayName);
    });
    const queued = recipients.length - rejectedNames.length;
    const summary = `${ctx.t("batchInvitesQueued", queued, recipients.length)}${rejectedNames.length ? ` ${ctx.t("batchInvitesRejected", rejectedNames.join(", "))}` : ""}`;
    ctx.flash(summary, rejectedNames.length ? "warning" : "success");
    await ctx.refresh();
  });
  renderBatch();
  renderResults();
  input.focus();
}
