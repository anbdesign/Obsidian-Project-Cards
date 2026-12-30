import { AbstractInputSuggest, Modal, PluginSettingTab, Setting, type App } from 'obsidian';
import { applyColor, folderColor, matchingFolders, palette, previewIcon } from './folders';
import type ProjectCards from './main';
import { iconGlyph, isGlyph, symbols } from './symbols';

export class IconPicker extends Modal {
  constructor(private plugin:ProjectCards, private path:string) {
    super(plugin.app);
  }
  onOpen() {
    this.setTitle('Folder icon and color');
    const host = this.contentEl;
    const preview = host.createDiv('pc-choice');
    const badge = preview.createSpan('pc-sample');
    const glyph = badge.createSpan('pc-symbol');
    preview.createSpan({text:this.path});
    let icon = this.plugin.icons.get(this.path);
    let color = this.plugin.colors.get(this.path);
    const path = this.path+'/';
    const ancestors = new Map(this.plugin.icons);
    ancestors.delete(this.path);
    const fallbackIcon = previewIcon(this.path,this.plugin.openRoots,ancestors);
    const fallbackColor = folderColor(path,this.plugin.colors,true);

    const colors = host.createDiv('pc-colors');
    const auto = colors.createEl('button',{text:'Auto',attr:{title:'Inherit color or use folder default'}});
    auto.onclick = ()=>{color=undefined; refresh();};
    for (const [label,value] of Object.entries(palette)) {
      const swatch = colors.createEl('button',{cls:'pc-swatch',attr:{'aria-label':label,title:label}});
      swatch.style.setProperty('--swatch',value);
      swatch.dataset.value = value;
      swatch.onclick = ()=>{color=value; refresh();};
    }
    const custom = colors.createEl('input',{type:'color',attr:{'aria-label':'Custom color',title:'Custom color'}});
    custom.value = color ?? fallbackColor;
    custom.oninput = ()=>{color=custom.value; refresh();};

    const controls = host.createDiv('pc-choice');
    const inherit = controls.createEl('button',{text:'Auto icon',attr:{title:'Inherit icon or use folder default'}});
    const input = controls.createEl('input',{
      cls:'pc-glyph-input',type:'text',placeholder:'Paste a symbol',attr:{'aria-label':'Paste one character',autocomplete:'off'}
    });
    if (icon && isGlyph(icon)) input.value = icon;
    input.oninput = ()=>{icon=input.value.trim() || undefined; refresh();};
    input.onfocus = ()=>input.select();
    inherit.onclick = ()=>{icon=undefined; input.value=''; refresh();};
    const grid = host.createDiv('pc-icons');
    for (const [name,character] of Object.entries(symbols)) {
      const button = grid.createEl('button',{attr:{'aria-label':name,title:name}});
      button.createSpan('pc-symbol').textContent = character;
      button.onclick = ()=>{icon=name; input.value=''; refresh();};
    }
    const actions = host.createDiv('pc-actions');
    const reset = actions.createEl('button',{text:'Reset both'});
    const save = actions.createEl('button',{text:'Save',cls:'mod-cta'});
    reset.onclick = ()=>{color=icon=undefined; input.value=''; refresh();};
    save.onclick = async ()=>{
      if (save.disabled) return;
      if (await this.plugin.assign(this.path,icon,color)) this.close();
    };
    function refresh() {
      const invalid = !!input.value && !isGlyph(input.value.trim());
      input.setAttribute('aria-invalid',String(invalid));
      save.disabled = invalid;
      glyph.textContent = iconGlyph(icon && !invalid ? icon : fallbackIcon);
      applyColor(badge,color ?? fallbackColor);
      custom.value = color ?? fallbackColor;
      auto.setAttribute('aria-pressed',String(!color));
      inherit.setAttribute('aria-pressed',String(!icon));
      for (const b of colors.querySelectorAll('button[data-value]')) {
        b.setAttribute('aria-pressed',String(b.getAttribute('data-value')===color));
      }
      for (const b of grid.querySelectorAll('button')) {
        b.setAttribute('aria-pressed',String(b.title===icon));
      }
    }
    refresh();
  }
}

class FolderSuggest extends AbstractInputSuggest<string> {
  protected getSuggestions(query:string) {
    const paths = this.app.vault.getAllFolders().filter(f=>!f.isRoot()).map(f=>f.path);
    return matchingFolders(paths,query).slice(0,this.limit || undefined);
  }
  renderSuggestion(path:string, el:HTMLElement) {
    el.setText(path);
  }
}

export class FolderSettings extends PluginSettingTab {
  constructor(app:App, private owner:ProjectCards) { super(app,owner); }
  private suggest?:FolderSuggest;
  private list?:HTMLElement;
  private edit = (path:string)=>{
    if (this.owner.canEdit()) new IconPicker(this.owner,path).open();
  };

  hide() {
    this.suggest?.close();
    this.suggest = undefined;
    this.owner.listeners.delete(this.renderList);
    this.owner.previewListeners.delete(this.renderList);
    this.list = undefined;
  }

  display() {
    this.hide();
    const host = this.containerEl;
    host.empty();
    new Setting(host).setName('Folder icons')
      .setDesc('Search by folder name or path. Subfolders inherit icons and colors independently.')
      .addSearch(search=>{
        search.setPlaceholder('Find a folder…');
        search.inputEl.setAttribute('aria-label','Find a folder');
        this.suggest = new FolderSuggest(this.app,search.inputEl);
        this.suggest.onSelect(path=>{
          this.suggest?.close();
          search.inputEl.blur();
          search.setValue('');
          this.edit(path);
        });
      });
    this.list = host.createDiv();
    this.owner.listeners.add(this.renderList);
    this.owner.previewListeners.add(this.renderList);
    this.renderList();
  }

  private renderList = ()=>{
    const host = this.list;
    if (!host) return;
    host.empty();
    for (const path of new Set([...this.owner.icons.keys(),...this.owner.colors.keys()])) {
      const name = this.owner.icons.get(path);
      const color = this.owner.colors.get(path);
      const label = name ? (isGlyph(name) ? 'Custom icon' : name) : 'Auto icon';
      const row = new Setting(host).setName(path).setDesc(label+' · '+(color ?? 'Auto color'))
        .addButton(b=>b.setButtonText('Change').onClick(()=>this.edit(path)))
        .addButton(b=>b.setButtonText('Reset').onClick(async ()=>{ await this.owner.assign(path); }));
      const badge = row.controlEl.createSpan('pc-sample');
      applyColor(badge,folderColor(path+'/',this.owner.colors));
      badge.createSpan('pc-symbol').textContent = iconGlyph(previewIcon(path,this.owner.openRoots,this.owner.icons));
      row.controlEl.prepend(badge);
    }
  }
}
