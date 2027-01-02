"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { User, Mail, Lock, Eye, EyeOff, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { createUser, clearUsersError } from "@/app/store/usersSlice";
import { branchApi } from "@/app/services/branch.service";
import { Branch } from "@/app/types/branch";
import { useToast } from "@/components/ui/toast";
import { BranchAccessFields } from "@/components/users/branch-access-fields";
import { isAllBranchUser } from "@/lib/branch-access";
import { useDefaultBranch } from "@/lib/use-default-branch";

const userSchema = z.object({
  name: z.string().min(2, "Min 2 characters"),
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Min 8 characters"),
  confirmPassword: z.string(),
  phone: z
    .string()
    .optional()
    .refine((value) => !value || /^\d{10}$/.test(value.replace(/[\s-]/g, "")), {
      message: "Phone number must be 10 digits",
    }),
  branchAccessType: z.enum(["ALL", "SELECTED"]).optional(),
  branchIds: z.array(z.string()).optional(),
}).refine((data) => data.password === data.confirmPassword, { message: "Passwords don't match", path: ["confirmPassword"] })
  .refine((data) => data.branchAccessType === "ALL" || (data.branchIds && data.branchIds.length > 0), {
    message: "Select at least one branch",
    path: ["branchIds"],
  });

type UserFormData = z.infer<typeof userSchema>;

export default function CreateUserPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isLoading, error } = useAppSelector((state) => state.users);
  const canGiveAllBranches = isAllBranchUser(useAppSelector((state) => state.auth.user));
  const { addToast } = useToast();

  const [showPassword, setShowPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [loadingBranches, setLoadingBranches] = React.useState(true);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      phone: "",
      branchAccessType: canGiveAllBranches ? "ALL" : "SELECTED",
      branchIds: [],
    },
  });

  const selectedBranchIds = watch("branchIds") || [];
  useDefaultBranch(canGiveAllBranches ? [] : branches, selectedBranchIds[0] ?? "", (branchId) =>
    setValue("branchIds", [branchId], { shouldValidate: true })
  );

  React.useEffect(() => {
    fetchBranches();
    return () => {
      dispatch(clearUsersError());
    };
  }, [dispatch]);

  // Refresh branches if they are changed elsewhere (e.g., new branch created)
  React.useEffect(() => {
    const handler = () => fetchBranches();
    try {
      window.addEventListener("branches:changed", handler as EventListener);
    } catch (e) {
      // ignore in SSR
    }
    return () => {
      try {
        window.removeEventListener("branches:changed", handler as EventListener);
      } catch (e) {}
    };
  }, []);

  const fetchBranches = async () => {
    setLoadingBranches(true);
    try {
      const response = await branchApi.getAll();
      const branchesData = Array.isArray(response.data)
        ? response.data
        : response.data?.branches ?? [];
      setBranches(branchesData);
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || "Failed to load branches";
      addToast(errorMsg, "error");
    } finally {
      setLoadingBranches(false);
    }
  };

  const onSubmit = async (data: UserFormData) => {
    setFormError(null);

    try {
      await dispatch(createUser({
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone || undefined,
        branchAccessType: data.branchAccessType as "ALL" | "SELECTED" | undefined,
        branchIds: data.branchAccessType === "SELECTED" ? data.branchIds : undefined,
        branchId: data.branchAccessType === "SELECTED" ? data.branchIds?.[0] : undefined,
      })).unwrap();

      addToast("User created successfully", "success");
      setTimeout(() => {
        router.push("/users");
      }, 1500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create user";
      setFormError(message);
      addToast(message, "error");
    }
  };

  return (
    <div className="space-y-5 p-6">
      <PageHeader
        title="Create User"
        description="Add a new user account"
        breadcrumbs={[{ label: "Users", href: "/users" }, { label: "Create User" }]}
      />

      {formError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{formError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid grid-cols-1 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-green-600" />Basic Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs">Full Name *</Label>
                    <Input
                      {...register("name")}
                      error={errors.name?.message}
                      icon={<User className="h-4 w-4" />}
                      className="mt-1"
                      disabled={isLoading}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Email *</Label>
                    <Input
                      {...register("email")}
                      type="email"
                      error={errors.email?.message}
                      icon={<Mail className="h-4 w-4" />}
                      className="mt-1"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Phone (Optional)</Label>
                  <Input
                    {...register("phone", {
                      onChange: (event) => {
                        event.target.value = event.target.value.replace(/\D/g, "").slice(0, 10);
                      },
                    })}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="9876543210"
                    error={errors.phone?.message}
                    className="mt-1"
                    disabled={isLoading}
                  />
                </div>
                <BranchAccessFields
                  allowAll={canGiveAllBranches}
                  branches={branches}
                  accessType={(watch("branchAccessType") as "ALL" | "SELECTED") || "ALL"}
                  branchIds={watch("branchIds") || []}
                  disabled={isLoading || loadingBranches}
                  error={errors.branchIds?.message}
                  onChange={({ accessType, branchIds }) => {
                    setValue("branchAccessType", accessType, { shouldDirty: true, shouldValidate: true });
                    setValue("branchIds", branchIds, { shouldDirty: true, shouldValidate: true });
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Lock className="h-4 w-4 text-green-600" />Credentials
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs">Password *</Label>
                    <div className="mt-1 relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        {...register("password")}
                        error={errors.password?.message}
                        icon={<Lock className="h-4 w-4" />}
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        disabled={isLoading}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Confirm Password *</Label>
                    <Input
                      type={showPassword ? "text" : "password"}
                      {...register("confirmPassword")}
                      error={errors.confirmPassword?.message}
                      icon={<Lock className="h-4 w-4" />}
                      className="mt-1"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardContent className="pt-5">
                <div className="w-full flex gap-5">
                  <Button type="submit" className="w-full h-9" loading={isLoading}>
                    <Save className="h-4 w-4 mr-2" />Create User
                  </Button>
                  <Link href="/users" className="w-full h-9">
                    <Button type="button" variant="outline" className="w-full h-9" disabled={isLoading}>Cancel</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}