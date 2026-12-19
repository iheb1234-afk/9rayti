import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiService } from '../../core/api/api.service';
import { AdvisorAnswer } from '../../core/api/models';
import { errorMessage } from '../../core/http/error-message';
import { LangService } from '../../core/i18n/lang.service';
import { TutorCardComponent } from '../tutor-card/tutor-card.component';
import { UI } from '../index';

/**
 * Conseiller IA de la page de recherche : l'étudiant décrit son besoin en une phrase (matière,
 * budget, date d'examen, langue du cours) et reçoit trois tuteurs de la base, chacun avec la
 * raison du choix. L'API demande à Gemini ; sans clé, ou si Gemini ne répond pas, ses règles
 * locales répondent (et c'est affiché).
 */
@Component({
  selector: 'app-advisor',
  imports: [TranslocoPipe, TutorCardComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './advisor.component.html',
  styleUrl: './advisor.component.scss',
})
export class AdvisorComponent {
  private readonly api = inject(ApiService);
  private readonly lang = inject(LangService);
  private readonly t = inject(TranslocoService);
  protected readonly examples = ['a', 'b', 'c'];
  protected readonly need = signal('');
  protected readonly busy = signal(false);
  protected readonly answer = signal<AdvisorAnswer | null>(null);
  protected readonly error = signal<string | null>(null);

  protected ready(): boolean {
    const n = this.need().trim().length;
    return n >= 5 && n <= 500 && !this.busy();
  }

  ask(): void {
    if (!this.ready()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.advisor(this.need().trim(), this.lang.lang()).subscribe({
      next: (a) => {
        this.answer.set(a);
        this.busy.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e));
        this.busy.set(false);
      },
    });
  }

  useExample(key: string): void {
    this.need.set(this.t.translate(`advisor.ex.${key}`));
    this.ask();
  }

  /** Entrée envoie, Maj+Entrée va à la ligne. */
  protected onEnter(e: Event): void {
    if ((e as KeyboardEvent).shiftKey) return;
    e.preventDefault();
    this.ask();
  }
}
