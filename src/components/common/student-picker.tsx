"use client";

import { useTranslations } from "next-intl";
import React, {
  type PropsWithChildren,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { VList } from "virtua";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useStudents } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

export type StudentPickerHandle = {
  open(): void;
};

export type StudentPickerProps = PropsWithChildren<{
  onStudentSelected?: (student: LayoutStudent) => void | Promise<void>;
  students?: LayoutStudent[];
  className?: string;
  placeholder?: string;
  noStudentText?: string;
  /** Needed inside dialogs and sheets, which keep anything outside from scrolling */
  modal?: boolean;
  ref?: React.Ref<StudentPickerHandle>;
  onCloseAutoFocus?: React.ComponentProps<
    typeof PopoverContent
  >["onCloseAutoFocus"];
}>;

function StudentItem({
  student,
  handleStudentSelected,
}: {
  student: LayoutStudent;
  handleStudentSelected: (student: LayoutStudent) => void;
}) {
  const iconUrl = useMemo(
    () => buildStudentIconUrl(student),
    [
      student,
    ],
  );

  return (
    <CommandItem
      value={student.name}
      keywords={student.searchTags}
      onSelect={() => handleStudentSelected(student)}
    >
      <div className="flex gap-2 items-center">
        <img src={iconUrl} alt={student.name} className="w-12" />
        {student.name}
      </div>
    </CommandItem>
  );
}

export const StudentPicker = React.memo(
  ({
    onStudentSelected,
    students: studentsProp,
    className,
    placeholder,
    noStudentText,
    modal,
    children,
    ref,
    onCloseAutoFocus,
  }: StudentPickerProps) => {
    const t = useTranslations();

    const { students: allStudents } = useStudents();
    const students = studentsProp ?? allStudents;

    const [studentPopoverOpen, setStudentPopoverOpen] = useState(false);
    const [searchInput, setSearchInput] = useState("");

    // An empty element at the top of the list, scrolled to when the query
    // changes so the best match is in view.
    const listTopRef = useRef<HTMLDivElement>(null);

    const finalNoStudentText = noStudentText ?? t("common.studentPicker.zds");

    const filteredStudents = useMemo(() => {
      if (!searchInput) {
        return students;
      }

      return orderStudentsByFuzzyNameQuery(students, searchInput.trim())
        .ordered;
    }, [
      students,
      searchInput,
    ]);

    const handleInputChange = useCallback((value: string) => {
      setTimeout(() => {
        listTopRef.current?.scrollIntoView();
      }, 0);

      setSearchInput(value);
    }, []);

    const openAndStartTyping = useCallback(
      (e: React.KeyboardEvent) => {
        if (studentPopoverOpen || e.ctrlKey || e.metaKey || e.altKey) {
          return;
        }

        if (e.key.length === 1 && e.key.match(/\S/)) {
          setStudentPopoverOpen(true);
          setSearchInput(e.key);
        }
      },
      [
        studentPopoverOpen,
      ],
    );

    const handleStudentSelected = useCallback(
      (student: LayoutStudent) => {
        onStudentSelected?.(student);
        setStudentPopoverOpen(false);
      },
      [
        onStudentSelected,
      ],
    );

    useImperativeHandle(
      ref,
      () => ({
        open() {
          setStudentPopoverOpen(true);
        },
      }),
      [],
    );

    useEffect(() => {
      if (!studentPopoverOpen) {
        setSearchInput("");
      }
    }, [
      studentPopoverOpen,
    ]);

    return (
      <Popover
        open={studentPopoverOpen}
        onOpenChange={setStudentPopoverOpen}
        modal={modal}
      >
        <PopoverTrigger asChild onKeyDown={openAndStartTyping}>
          {children}
        </PopoverTrigger>

        <PopoverContent
          // Focus only returns to the trigger once the closing animation is over,
          // and until then Tab and anything typed would be lost
          className={cn(
            "p-0 border rounded-md mt-1 data-[state=closed]:animate-none!",
            className,
          )}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={placeholder}
              className="h-9"
              value={searchInput}
              onValueChange={handleInputChange}
            />

            <CommandList>
              <div ref={listTopRef} />

              <CommandEmpty>{finalNoStudentText}</CommandEmpty>

              <CommandGroup>
                <VList
                  style={{
                    height: 290,
                  }}
                >
                  {filteredStudents.map((student) => (
                    <StudentItem
                      key={student.id}
                      student={student}
                      handleStudentSelected={handleStudentSelected}
                    />
                  ))}
                </VList>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  },
);
