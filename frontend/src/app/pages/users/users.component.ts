import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {
  CreateUserRequest,
  UpdateUserRequest,
  User,
  UsersService,
} from '../../core/services/users.service';

@Component({
  selector: 'app-users',
  imports: [ReactiveFormsModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  readonly currentUser = this.authService.getCurrentUser();

  users: User[] = [];
  isLoading = false;
  isSaving = false;
  isFormVisible = false;
  selectedUserId: number | null = null;
  errorMessage = '';
  formErrorMessage = '';

  readonly userForm = this.formBuilder.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.minLength(6)]],
    fullName: ['', [Validators.required]],
    role: ['standard' as 'admin' | 'standard', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadUsers();
  }

  get isEditMode(): boolean {
    return this.selectedUserId !== null;
  }

  loadUsers(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.usersService.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.isLoading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.isLoading = false;
        this.handleRequestError(error);
        this.changeDetectorRef.markForCheck();
      },
    });
  }

  openCreateForm(): void {
    this.selectedUserId = null;
    this.formErrorMessage = '';
    this.isFormVisible = true;

    this.userForm.reset({
      username: '',
      password: '',
      fullName: '',
      role: 'standard',
    });

    this.userForm.controls.password.setValidators([Validators.required, Validators.minLength(6)]);

    this.userForm.controls.password.updateValueAndValidity();
  }

  openEditForm(user: User): void {
    this.selectedUserId = user.id;
    this.formErrorMessage = '';
    this.isFormVisible = true;

    this.userForm.reset({
      username: user.username,
      password: '',
      fullName: user.fullName,
      role: user.role,
    });

    this.userForm.controls.password.setValidators([Validators.minLength(6)]);

    this.userForm.controls.password.updateValueAndValidity();
  }

  cancelForm(): void {
    this.isFormVisible = false;
    this.selectedUserId = null;
    this.formErrorMessage = '';
    this.userForm.reset();
  }

  onSubmit(): void {
    if (this.userForm.invalid || this.isSaving) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    this.formErrorMessage = '';

    const formValue = this.userForm.getRawValue();

    if (this.isEditMode && this.selectedUserId !== null) {
      const updateRequest: UpdateUserRequest = {
        username: formValue.username,
        fullName: formValue.fullName,
        role: formValue.role,
      };

      if (formValue.password) {
        updateRequest.password = formValue.password;
      }

      this.usersService.updateUser(this.selectedUserId, updateRequest).subscribe({
        next: () => {
          this.isSaving = false;
          this.cancelForm();
          this.loadUsers();
          this.changeDetectorRef.markForCheck();
        },
        error: (error: HttpErrorResponse) => {
          this.isSaving = false;
          this.handleFormError(error);
          this.changeDetectorRef.markForCheck();
        },
      });

      return;
    }

    const createRequest: CreateUserRequest = {
      username: formValue.username,
      password: formValue.password,
      fullName: formValue.fullName,
      role: formValue.role,
    };

    this.usersService.createUser(createRequest).subscribe({
      next: () => {
        this.isSaving = false;
        this.cancelForm();
        this.loadUsers();
        this.changeDetectorRef.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving = false;
        this.handleFormError(error);
        this.changeDetectorRef.markForCheck();
      },
    });
  }

  deleteUser(user: User): void {
    const shouldDelete = confirm(
      `${user.fullName} kullanıcısını silmek istediğinizden emin misiniz?`,
    );

    if (!shouldDelete) {
      return;
    }

    this.usersService.deleteUser(user.id).subscribe({
      next: () => {
        this.loadUsers();
        this.changeDetectorRef.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.handleRequestError(error);
        this.changeDetectorRef.markForCheck();
      },
    });
  }

  logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  private handleFormError(error: HttpErrorResponse): void {
    if (error.status === 409) {
      this.formErrorMessage = 'Bu kullanıcı adı daha önce kullanılmış.';
      return;
    }

    if (error.status === 401) {
      this.authService.logout();
      void this.router.navigate(['/login']);
      return;
    }

    if (error.status === 403) {
      this.formErrorMessage = 'Bu işlemi gerçekleştirmek için admin yetkisine sahip olmalısınız.';
      return;
    }

    this.formErrorMessage = 'İşlem sırasında bir hata oluştu. Lütfen tekrar deneyin.';
  }

  private handleRequestError(error: HttpErrorResponse): void {
    if (error.status === 401) {
      this.authService.logout();
      void this.router.navigate(['/login']);
      return;
    }

    if (error.status === 403) {
      this.errorMessage = 'Bu sayfayı görüntülemek için admin yetkisine sahip olmalısınız.';
      return;
    }

    this.errorMessage = 'Kullanıcı listesi yüklenirken bir hata oluştu.';
  }
}
