import { AbstractInputSuggest, Modal, PluginSettingTab, Setting, type App } from 'obsidian';
import { matchingFolders } from './folders';
import type ProjectCards from './main';
import { iconGlyph, isGlyph, symbols } from './symbols';

export class IconPicker extends Modal {
  constructor(private plugin:ProjectCards, private path:string) {
    super(plugin.app);
  }
  onOpen() {
    this.setTitle('Folder icon');
    this.contentEl.createEl('p',{text:this.path+' and its subfolders'});
    const select = async (icon?:string)=>{
      await this.plugin.assign(this.path,icon);
      this.close();
    };
    const current = this.plugin.icons.get(this.path) ?? '';
    const custom = new Setting(this.contentEl).setName('Paste a symbol')
      .setDesc('Use one character copied from SF Symbols or another app.');
    const input = custom.controlEl.createEl('input',{
      cls:'pc-glyph-input',type:'text',attr:{'aria-label':'Paste one character',autocomplete:'off'}
    });
    if (isGlyph(current)) input.value = current;
    const save = custom.controlEl.createEl('button',{text:'Use icon'});
    const validate = ()=>{
      save.disabled = !isGlyph(input.value.trim());
      input.setAttribute('aria-invalid',String(!!input.value && save.disabled));
    };
    input.oninput = validate;
    input.onfocus = ()=>input.select();
    save.onclick = ()=>void select(input.value.trim());
    validate();
    const grid = this.contentEl.createDiv('pc-icons');
    for (const [name,character] of Object.entries(symbols)) {
      const button = grid.createEl('button',{attr:{'aria-label':name,title:name}});
      button.setAttribute('aria-pressed',String(current===name));
      button.createSpan('pc-symbol').textContent = character;
      button.onclick = ()=>void select(name);
    }
    new Setting(this.contentEl).addButton(b=>b.setButtonText('Use inherited or default icon').onClick(()=>select()));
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
  private edit = (path:string)=>new IconPicker(this.owner,path).open();

  hide() {
    this.suggest?.close();
    this.suggest = undefined;
    this.owner.listeners.delete(this.renderList);
    this.list = undefined;
  }

  display() {
    this.hide();
    const host = this.containerEl;
    host.empty();
    new Setting(host).setName('Folder icons')
      .setDesc('Search by folder name or path. Subfolders inherit the closest assigned icon.')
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
    this.renderList();
  }

  private renderList = ()=>{
    const host = this.list;
    if (!host) return;
    host.empty();
    for (const [path,name] of this.owner.icons) {
      const row = new Setting(host).setName(path).setDesc(isGlyph(name) ? 'Custom icon' : name)
        .addButton(b=>b.setButtonText('Change').onClick(()=>this.edit(path)))
        .addButton(b=>b.setButtonText('Reset').onClick(()=>this.owner.assign(path)));
      const glyph = row.controlEl.createSpan('pc-symbol');
      glyph.textContent = iconGlyph(name);
      row.controlEl.prepend(glyph);
    }
  }
}
