import { Modal, PluginSettingTab, Setting, type App } from 'obsidian';
import type ProjectCards from './main';
import { symbols } from './symbols';

export class IconPicker extends Modal {
  constructor(private plugin:ProjectCards, private path:string, private changed:()=>void) {
    super(plugin.app);
  }
  onOpen() {
    this.setTitle('Folder icon');
    this.contentEl.createEl('p',{text:this.path+' and its subfolders'});
    const select = async (icon?:string)=>{
      await this.plugin.assign(this.path,icon);
      this.changed();
      this.close();
    };
    const grid = this.contentEl.createDiv('pc-icons');
    for (const [name,character] of Object.entries(symbols)) {
      const button = grid.createEl('button',{attr:{'aria-label':name,title:name}});
      button.setAttribute('aria-pressed',String(this.plugin.icons.get(this.path)===name));
      button.createSpan('pc-symbol').textContent = character;
      button.onclick = ()=>void select(name);
    }
    new Setting(this.contentEl).addButton(b=>b.setButtonText('Use inherited or default icon').onClick(()=>select()));
  }
}

export class FolderSettings extends PluginSettingTab {
  constructor(app:App, private owner:ProjectCards) { super(app,owner); }
  display() {
    const host = this.containerEl;
    host.empty();
    const edit = (path:string)=>new IconPicker(this.owner,path,()=>this.display()).open();
    new Setting(host).setName('Folder icons')
      .setDesc('Choose a folder or right-click it in Files. Subfolders inherit the closest assigned icon.')
      .addDropdown(d=>{
        d.addOption('','Choose folder…');
        for (const f of this.app.vault.getAllFolders().sort((a,b)=>a.path.localeCompare(b.path))) {
          if (!f.isRoot()) d.addOption(f.path,f.path);
        }
        d.onChange(path=>{d.setValue(''); if(path) edit(path);});
      });
    for (const [path,name] of this.owner.icons) {
      const row = new Setting(host).setName(path).setDesc(name)
        .addButton(b=>b.setButtonText('Change').onClick(()=>edit(path)))
        .addButton(b=>b.setButtonText('Reset').onClick(async ()=>{
          await this.owner.assign(path);
          this.display();
        }));
      const glyph = row.controlEl.createSpan('pc-symbol');
      glyph.textContent = symbols[name];
      row.controlEl.prepend(glyph);
    }
  }
}
