import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/board.dart';
import '../core/models.dart';
import '../l10n/app_localizations.dart';
import '../state/board_state.dart';
import '../state/providers.dart' hide openLink;
import 'board_widgets.dart';
import 'chat_page.dart';
import 'chat_widgets.dart';
import 'waiting_tab.dart';

/// One card (the panel's `NeedDetail`): its title, status and project; what the person said; its description and what
/// it was filed with; what waits for them; what it waits for; what was delivered; the tasks behind it. Start it, rename
/// it, mark it done, drop it, merge it into another, move it to a project, archive or restore it.
class CardPage extends ConsumerStatefulWidget {
  const CardPage({super.key, required this.needRef});

  /// Its id or reference (`OPC-12`).
  final String needRef;

  @override
  ConsumerState<CardPage> createState() => _CardPageState();
}

class _CardPageState extends ConsumerState<CardPage> {
  bool _busy = false;

  NeedNotifier get _need => ref.read(needProvider(widget.needRef).notifier);

  Future<void> _run(Future<Refusal?> Function() action, String okText) async {
    if (_busy) return;
    setState(() => _busy = true);
    final r = await action();
    if (!mounted) return;
    setState(() => _busy = false);
    sayRefusal(context, r, okText);
  }

  Future<String?> _ask({required String title, required String label, String initial = '', int maxLength = 80, int lines = 1}) =>
      showDialog<String>(
        context: context,
        builder: (_) => _AskDialog(title: title, label: label, initial: initial, maxLength: maxLength, lines: lines),
      );

  Future<bool> _confirm(String title, String body, String yes, {bool danger = false}) async {
    final l = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: Text(title),
        content: Text(body),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: Text(l.cancel)),
          FilledButton(
            style: danger ? FilledButton.styleFrom(backgroundColor: Theme.of(d).colorScheme.error) : null,
            onPressed: () => Navigator.pop(d, true),
            child: Text(yes),
          ),
        ],
      ),
    );
    return ok ?? false;
  }

  /// Who takes a card that starts: the dispatcher (null pick = it decides) or a teammate. Null when cancelled.
  Future<String?> _pickAssignee(List<Bot> mates, Bot? front) async {
    final l = AppLocalizations.of(context);
    if (mates.isEmpty) return '';
    return showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        child: ListView(shrinkWrap: true, children: [
          Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(l.cardAssignee, style: const TextStyle(fontWeight: FontWeight.w600))),
          ListTile(leading: const Icon(Icons.hub_outlined), title: Text(l.cardToDispatcher(front?.displayName ?? l.dispatcher)), subtitle: Text(l.cardDispatcherHint), onTap: () => Navigator.pop(sheet, '')),
          for (final b in mates) ListTile(leading: const Icon(Icons.smart_toy_outlined), title: Text('${b.displayName} (@${b.handle})'), onTap: () => Navigator.pop(sheet, b.id)),
        ]),
      ),
    );
  }

  Future<void> _start(NeedView v, List<Bot> mates, Bot? front) async {
    final l = AppLocalizations.of(context);
    final who = await _pickAssignee(mates, front);
    if (who == null || !mounted) return;
    await _run(() => _need.post('start', {'assignee': who}), l.cardStarted);
  }

  Future<void> _rename(NeedView v) async {
    final l = AppLocalizations.of(context);
    final t = await _ask(title: l.needRename, label: l.needTitleLabel, initial: v.row.title);
    if (t == null || t.trim().isEmpty || !mounted) return;
    await _run(() => _need.post('rename', {'title': t.trim()}), l.needRenamed);
  }

  Future<void> _describe(NeedView v) async {
    final l = AppLocalizations.of(context);
    final t = await _ask(title: l.cardDescription, label: l.cardDescription, initial: v.description, maxLength: 20000, lines: 6);
    if (t == null || !mounted) return;
    await _run(() => _need.save({'description': t}), l.cardSaved);
  }

  Future<void> _move(NeedView v, List<Project> projects) async {
    final l = AppLocalizations.of(context);
    final picked = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        child: ListView(shrinkWrap: true, children: [
          Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(l.needMoveTo, style: const TextStyle(fontWeight: FontWeight.w600))),
          ListTile(title: Text(l.noProject), trailing: v.row.projectId.isEmpty ? const Icon(Icons.check) : null, onTap: () => Navigator.pop(sheet, '')),
          for (final p in projects)
            ListTile(
              leading: CardRefChip(p.key),
              title: Text(p.name),
              trailing: v.row.projectId == p.id ? const Icon(Icons.check) : null,
              onTap: () => Navigator.pop(sheet, p.id),
            ),
        ]),
      ),
    );
    if (picked == null || picked == v.row.projectId || !mounted) return;
    await _run(() => _need.save({'projectId': picked}), l.cardMoved);
  }

  Future<void> _merge(NeedView v) async {
    final l = AppLocalizations.of(context);
    final rows = ref.read(boardProvider).items ?? const <NeedRow>[];
    final others = [for (final r in rows) if (r.id != v.id && r.status != 'stopped') r];
    final target = await showModalBottomSheet<NeedRow>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheet) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(sheet).height * 0.7),
          child: ListView(shrinkWrap: true, children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(l.needMergePick, style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text(l.needMergeHint, style: TextStyle(fontSize: 12.5, color: Theme.of(sheet).colorScheme.onSurfaceVariant)),
              ]),
            ),
            for (final r in others)
              ListTile(
                leading: r.ref.isEmpty ? null : CardRefChip(r.ref),
                title: Text(taskTitle(l, r.title), maxLines: 2, overflow: TextOverflow.ellipsis),
                trailing: NeedChip(r),
                onTap: () => Navigator.pop(sheet, r),
              ),
          ]),
        ),
      ),
    );
    if (target == null || !mounted) return;
    if (!await _confirm(l.needMergeTitle(target.ref.isNotEmpty ? target.ref : target.title, v.row.title), l.needMergeHint, l.needMerge)) return;
    if (!mounted) return;
    NeedView? into;
    await _run(() => _need.post('merge', {'into': target.id}, onView: (x) => into = x), l.needMerged);
    // The card that took it.
    if (!mounted || into == null || into!.id == v.id) return;
    unawaited(ref.read(boardProvider.notifier).reload());
    unawaited(Navigator.of(context).pushReplacement(MaterialPageRoute<void>(builder: (_) => CardPage(needRef: into!.id))));
  }

  Future<void> _wait(NeedView v, List<String> ids, {String? startWith}) =>
      _run(() => _need.save({'after': ids, 'startWith': ?startWith}), AppLocalizations.of(context).cardSaved);

  Future<void> _addWait(NeedView v) async {
    final l = AppLocalizations.of(context);
    final rows = ref.read(boardProvider).items ?? const <NeedRow>[];
    final ids = [for (final a in v.row.after) a.id];
    final choices = waitable(rows, v.id, ids);
    final picked = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheet) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(sheet).height * 0.7),
          child: ListView(shrinkWrap: true, children: [
            Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(l.afterAdd, style: const TextStyle(fontWeight: FontWeight.w600))),
            for (final r in choices)
              ListTile(
                leading: r.ref.isEmpty ? null : CardRefChip(r.ref),
                title: Text(taskTitle(l, r.title), maxLines: 2, overflow: TextOverflow.ellipsis),
                trailing: NeedChip(r),
                onTap: () => Navigator.pop(sheet, r.id),
              ),
          ]),
        ),
      ),
    );
    if (picked == null || !mounted) return;
    await _wait(v, [...ids, picked]);
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final cs = Theme.of(context).colorScheme;
    final data = ref.watch(needProvider(widget.needRef));
    final s = ref.watch(botsProvider.select((x) => x.shown));
    final projects = ref.watch(projectsProvider).items ?? const <Project>[];
    // The other cards, for merging and waiting.
    ref.watch(boardProvider);
    final v = data.view;
    if (v == null) {
      return Scaffold(
        appBar: AppBar(title: Text(l.needs)),
        body: Column(children: [
          const LinkBanner(),
          Expanded(child: Center(child: data.loaded && data.failed ? Text(l.needMissing) : const CircularProgressIndicator())),
        ]),
      );
    }
    final row = v.row;
    final front = s?.bot(s.primaryId) ?? s?.bots.where((b) => b.isDispatcher).firstOrNull;
    final mates = [for (final b in s?.bots ?? const <Bot>[]) if (b.id != front?.id) b];
    final faint = TextStyle(fontSize: 12.5, color: cs.outline);
    final asking = v.asking;
    final waits = row.after;

    // A heading in grey over a white rounded block, as iOS groups a page.
    Widget section(String title, List<Widget> children, {Widget? right, bool flush = false}) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 22, 0, 8),
            child: Row(children: [
              Expanded(child: Text(title, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: cs.onSurfaceVariant))),
              ?right,
            ]),
          ),
          Container(
            padding: flush ? const EdgeInsets.symmetric(vertical: 4) : const EdgeInsets.all(14),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: cs.surfaceContainerLowest, borderRadius: BorderRadius.circular(16)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
          ),
        ]);
    // Rows inside a block, a hairline between.
    List<Widget> rows(List<Widget> items) => [
          for (var i = 0; i < items.length; i++) ...[
            if (i > 0) const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Divider(height: 1)),
            items[i],
          ],
        ];

    final canStart = row.startable && !row.archived;
    final canClose = (row.open || row.status == 'todo') && !row.archived;
    final start = FilledButton.icon(
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
      onPressed: _busy || front == null ? null : () => unawaited(_start(v, mates, front)),
      icon: const Icon(Icons.play_arrow_rounded, size: 22),
      label: Text(l.cardStart),
    );
    final done = OutlinedButton.icon(
      onPressed: _busy
          ? null
          : () async {
              if (row.open && !await confirmCardDone(context, row)) return;
              await _run(() => _need.post('done', const {}), l.cardMarkedDone);
            },
      icon: Icon(Icons.check_rounded, size: 18, color: okColor(context)),
      label: Text(l.cardMarkDone),
    );
    final drop = OutlinedButton.icon(
      style: OutlinedButton.styleFrom(foregroundColor: cs.error),
      onPressed: _busy
          ? null
          : () async {
              if (!await _confirm(l.needDropTitle(row.title), l.needDropBody, l.needDrop, danger: true)) return;
              await _run(() => _need.post('drop', const {}), l.needDropped);
            },
      icon: const Icon(Icons.block_rounded, size: 18),
      label: Text(l.needDrop),
    );
    final actions = <Widget>[
      if (canStart) start,
      if (canStart && canClose) const SizedBox(height: 8),
      if (canClose) Row(children: [Expanded(child: done), const SizedBox(width: 8), Expanded(child: drop)]),
      if (row.archived)
        OutlinedButton.icon(onPressed: _busy ? null : () => unawaited(_run(() => _need.post('unarchive', const {}), l.cardRestored)), icon: const Icon(Icons.unarchive_outlined, size: 18), label: Text(l.cardRestore)),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(row.ref.isNotEmpty ? row.ref : l.needs),
        actions: [
          PopupMenuButton<String>(
            tooltip: l.more,
            onSelected: (a) {
              switch (a) {
                case 'rename':
                  unawaited(_rename(v));
                case 'describe':
                  unawaited(_describe(v));
                case 'move':
                  unawaited(_move(v, projects));
                case 'merge':
                  unawaited(_merge(v));
                case 'archive':
                  unawaited(_run(() => _need.post('archive', const {}), l.cardArchivedToast));
              }
            },
            itemBuilder: (_) => [
              PopupMenuItem(value: 'rename', child: ListTile(dense: true, leading: const Icon(Icons.edit_outlined), title: Text(l.needRename))),
              PopupMenuItem(value: 'describe', child: ListTile(dense: true, leading: const Icon(Icons.notes), title: Text(l.cardDescription))),
              PopupMenuItem(value: 'move', child: ListTile(dense: true, leading: const Icon(Icons.drive_file_move_outline), title: Text(l.needMoveTo))),
              if (!row.archived) PopupMenuItem(value: 'merge', child: ListTile(dense: true, leading: const Icon(Icons.call_merge), title: Text(l.needMerge))),
              if (row.archivable && !row.archived)
                PopupMenuItem(value: 'archive', child: ListTile(dense: true, leading: const Icon(Icons.inventory_2_outlined), title: Text(l.cardArchive), subtitle: Text(l.cardArchiveHint))),
            ],
          ),
        ],
      ),
      body: Column(children: [
        const LinkBanner(),
        if (_busy) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => _need.reload(),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 40),
              children: [
                Text(taskTitle(l, row.title), style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, height: 1.3, color: cs.onSurface)),
                const SizedBox(height: 10),
                Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                  NeedChip(row),
                  if (row.archived) Tag(l.cardArchived, color: cs.outline),
                  // The project it is filed under; changing it gives the card a number there.
                  ActionChip(
                    avatar: const Icon(Icons.folder_outlined, size: 16),
                    label: Text(row.projectId.isEmpty ? l.noProject : (projects.where((p) => p.id == row.projectId).map((p) => '${p.key} · ${p.name}').firstOrNull ?? row.ref)),
                    visualDensity: VisualDensity.compact,
                    onPressed: _busy ? null : () => unawaited(_move(v, projects)),
                  ),
                  Text(row.via == 'board' ? l.cardFiledWhen(fmtAgo(context, row.createdAt)) : l.needAsked(fmtAgo(context, row.createdAt)), style: faint),
                  if (row.status == 'done' && row.endedAt > 0) Text(l.needDelivered(fmtAgo(context, row.endedAt)), style: faint),
                  for (final link in row.links)
                    InkWell(onTap: link.url.isEmpty ? null : () => unawaited(openLink(link.url)), child: Text(link.ref, style: TextStyle(fontSize: 12.5, color: cs.primary))),
                ]),
                if (row.auto) Padding(padding: const EdgeInsets.only(top: 6), child: Text(l.needAutoHint, style: faint)),
                if (actions.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 18), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: actions)),
                if (asking != null)
                  Container(
                    margin: const EdgeInsets.only(top: 18),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: warnColor(context).withValues(alpha: 0.09),
                      border: Border.all(color: warnColor(context).withValues(alpha: 0.35)),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        PartyAvatar(party: partyOf(l, s, asking.botId), size: 18),
                        const SizedBox(width: 6),
                        Text(l.needQuestion(partyOf(l, s, asking.botId).name), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                      ]),
                      const SizedBox(height: 6),
                      Folded(text: asking.preview, lines: 6, child: MarkdownText(asking.preview, style: const TextStyle(fontSize: 13.5))),
                      const SizedBox(height: 6),
                      FilledButton(onPressed: () => openTask(context, asking.ticket), child: Text(l.needAnswer)),
                    ]),
                  ),
                // What a card in To do waits for, and who takes it then.
                if (row.status == 'todo')
                  section(l.cardAfter, [
                    Text(
                      waits.isEmpty ? l.afterNoneHint : (row.afterError.isNotEmpty ? l.afterFailedHint(row.afterError) : (row.afterStuck ? l.afterStuckHint : l.afterHint)),
                      style: TextStyle(fontSize: 12.5, color: row.afterError.isNotEmpty || row.afterStuck ? warnColor(context) : cs.onSurfaceVariant),
                    ),
                    const SizedBox(height: 8),
                    Wrap(spacing: 6, runSpacing: 6, children: [
                      for (final a in waits)
                        InputChip(
                          label: Text('${a.ref.isNotEmpty ? '${a.ref} ' : ''}${a.title} · ${needStatusLabel(l, a.status)}', overflow: TextOverflow.ellipsis),
                          side: a.stuck ? BorderSide(color: warnColor(context)) : null,
                          deleteButtonTooltipMessage: l.afterRemove,
                          onDeleted: _busy ? null : () => unawaited(_wait(v, [for (final x in waits) if (x.id != a.id) x.id])),
                        ),
                      ActionChip(avatar: const Icon(Icons.add, size: 16), label: Text(l.afterAdd), onPressed: _busy ? null : () => unawaited(_addWait(v))),
                    ]),
                    if (waits.isNotEmpty && mates.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: DropdownButton<String>(
                          isExpanded: true,
                          value: mates.any((b) => b.id == row.startWith) ? row.startWith : '',
                          onChanged: _busy ? null : (x) => unawaited(_wait(v, [for (final a in waits) a.id], startWith: x ?? '')),
                          items: [
                            DropdownMenuItem(value: '', child: Text(l.afterThenDispatcher(front?.displayName ?? l.dispatcher))),
                            for (final b in mates) DropdownMenuItem(value: b.id, child: Text(l.afterThenBot(b.displayName))),
                          ],
                        ),
                      ),
                  ]),
                // What the card is about, as the person wrote it on the board.
                if (v.description.isNotEmpty || row.via == 'board')
                  section(
                    l.cardDescription,
                    [
                      v.description.isNotEmpty
                          ? Folded(text: v.description, lines: 12, child: MarkdownText(v.description, style: const TextStyle(fontSize: 15)))
                          : Text(l.cardNoDescription, style: faint),
                    ],
                    right: TextButton(
                      style: TextButton.styleFrom(visualDensity: VisualDensity.compact, minimumSize: const Size(0, 28), padding: const EdgeInsets.symmetric(horizontal: 8)),
                      onPressed: _busy ? null : () => unawaited(_describe(v)),
                      child: Text(l.edit),
                    ),
                  ),
                if (v.images.isNotEmpty || v.files.isNotEmpty)
                  section(l.cardAttachments, [
                    if (v.images.isNotEmpty) ChatImages(images: v.images, max: 120),
                    if (v.files.isNotEmpty)
                      Wrap(spacing: 6, runSpacing: 6, children: [
                        for (final f in v.files)
                          InputChip(
                            avatar: const Icon(Icons.insert_drive_file_outlined, size: 16),
                            label: Text(f.name, overflow: TextOverflow.ellipsis),
                            tooltip: f.path,
                            // Before it is handed out, a file can be taken off (one moved since keeps it from starting).
                            onDeleted: row.startable && !_busy
                                ? () => unawaited(_run(() => _need.save({'files': [for (final x in v.files) if (x.path != f.path) x.path]}), l.cardSaved))
                                : null,
                            deleteButtonTooltipMessage: l.removeFile,
                          ),
                      ]),
                    if (row.startable && v.images.isNotEmpty)
                      Wrap(spacing: 6, children: [
                        for (final i in v.images)
                          ActionChip(
                            avatar: const Icon(Icons.close, size: 14),
                            label: Text(i.name.isNotEmpty ? i.name : l.removeImage, overflow: TextOverflow.ellipsis),
                            tooltip: l.removeImage,
                            onPressed: _busy ? null : () => unawaited(_run(() => _need.save({'images': [for (final x in v.images) if (x.id != i.id) x.id]}), l.cardSaved)),
                          ),
                      ]),
                  ]),
                if (!(row.via == 'board' && v.yourWords.isEmpty))
                  section(l.needYourWords, [
                    if (v.yourWords.isEmpty) Text('—', style: faint),
                    ...rows([
                      for (final a in v.yourWords)
                        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(fmtAgo(context, a.at), style: faint),
                          const SizedBox(height: 4),
                          Folded(text: a.text, lines: 6, child: MarkdownText(a.text, style: const TextStyle(fontSize: 15))),
                        ]),
                    ]),
                  ]),
                section(l.needResults, [
                  if (v.results.isEmpty) Text(l.needNoResults, style: faint),
                  ...rows([
                    for (final r in v.results)
                      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          PartyAvatar(party: partyOf(l, s, r.botId), size: 20),
                          const SizedBox(width: 8),
                          // The name and the time share what the button leaves, so a longer time ("12 d ago", a date) is cut short, not pushed off the row.
                          Expanded(
                            child: Row(children: [
                              Flexible(child: Text(partyOf(l, s, r.botId).name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600))),
                              const SizedBox(width: 6),
                              Flexible(child: Text(fmtAgo(context, r.at), maxLines: 1, overflow: TextOverflow.ellipsis, style: faint)),
                            ]),
                          ),
                          if (r.ticket.isNotEmpty)
                            TextButton(
                              style: TextButton.styleFrom(visualDensity: VisualDensity.compact, padding: const EdgeInsets.symmetric(horizontal: 8), minimumSize: const Size(0, 32)),
                              onPressed: () => openTask(context, r.ticket),
                              child: Text(l.cardOpenTask),
                            ),
                        ]),
                        const SizedBox(height: 6),
                        Folded(text: r.text, lines: 10, child: MarkdownText(r.text, style: const TextStyle(fontSize: 15))),
                      ]),
                  ]),
                ]),
                section(l.needTasks(v.tickets.length), flush: true, [
                  if (v.tickets.isEmpty) Padding(padding: const EdgeInsets.all(10), child: Text(l.cardNoTasks, style: faint)),
                  for (var i = 0; i < v.tickets.length; i++) ...[
                    if (i > 0) const Divider(indent: 64, height: 1),
                    TaskRowView(row: v.tickets[i]),
                  ],
                ]),
              ],
            ),
          ),
        ),
      ]),
    );
  }
}

/// One line or a few, edited in a dialog: the dialog owns its text, which lives until the dialog has closed.
class _AskDialog extends StatefulWidget {
  const _AskDialog({required this.title, required this.label, required this.initial, required this.maxLength, required this.lines});

  final String title;
  final String label;
  final String initial;
  final int maxLength;
  final int lines;

  @override
  State<_AskDialog> createState() => _AskDialogState();
}

class _AskDialogState extends State<_AskDialog> {
  late final _text = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return AlertDialog(
      title: Text(widget.title),
      content: TextField(
        controller: _text,
        autofocus: true,
        maxLength: widget.maxLength,
        minLines: widget.lines,
        maxLines: widget.lines == 1 ? 1 : 12,
        decoration: InputDecoration(labelText: widget.label),
        onSubmitted: widget.lines == 1 ? (v) => Navigator.pop(context, v) : null,
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: Text(l.cancel)),
        FilledButton(onPressed: () => Navigator.pop(context, _text.text), child: Text(l.save)),
      ],
    );
  }
}
